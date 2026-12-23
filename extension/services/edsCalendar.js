import Gio from 'gi://Gio';

import {
    CALENDAR_SOURCE_UID_PREFIX,
    buildEventPayload,
    getCalendarDisplayName,
    getCalendarSourceUid,
    pickDefaultCalendarColor,
    shouldSyncItem,
} from '../core/calendarSyncPlan.js';

const CONNECT_TIMEOUT_SECONDS = 30;

let _edsModulesPromise = null;

async function loadEdsModules() {
    if (!_edsModulesPromise) {
        _edsModulesPromise = (async () => {
            const [edsMod, ecalMod, icalMod] = await Promise.all([
                import('gi://EDataServer?version=1.2'),
                import('gi://ECal?version=2.0'),
                import('gi://ICalGLib?version=3.0'),
            ]);
            return {
                EDataServer: edsMod.default,
                ECal: ecalMod.default,
                ICalGLib: icalMod.default,
            };
        })().catch(err => {
            _edsModulesPromise = null;
            throw err;
        });
    }
    return _edsModulesPromise;
}

function errorMessage(err) {
    return err?.message || String(err);
}

function isNotFoundError(err, ECal) {
    if (!err)
        return false;
    if (ECal?.ClientError?.OBJECT_NOT_FOUND !== undefined && err.code === ECal.ClientError.OBJECT_NOT_FOUND) {
        if (err.domain === ECal.ClientError.quark?.())
            return true;
    }
    const msg = errorMessage(err).toLowerCase();
    return msg.includes('object not found') || msg.includes('not found');
}

function createSourceRegistry(EDataServer, cancellable) {
    return new Promise((resolve, reject) => {
        EDataServer.SourceRegistry.new(cancellable, (_obj, res) => {
            try {
                resolve(EDataServer.SourceRegistry.new_finish(res));
            } catch (err) {
                reject(err);
            }
        });
    });
}

function commitSource(registry, source, cancellable) {
    return new Promise((resolve, reject) => {
        registry.commit_source(source, cancellable, (obj, res) => {
            try {
                resolve(obj.commit_source_finish(res));
            } catch (err) {
                reject(err);
            }
        });
    });
}

function writeSource(source, cancellable) {
    return new Promise((resolve, reject) => {
        source.write(cancellable, (obj, res) => {
            try {
                resolve(obj.write_finish(res));
            } catch (err) {
                reject(err);
            }
        });
    });
}

function removeSource(source, cancellable) {
    return new Promise((resolve, reject) => {
        source.remove(cancellable, (obj, res) => {
            try {
                resolve(obj.remove_finish(res));
            } catch (err) {
                reject(err);
            }
        });
    });
}

function connectCalClient(ECal, source, cancellable) {
    return new Promise((resolve, reject) => {
        ECal.Client.connect(
            source,
            ECal.ClientSourceType.EVENTS,
            CONNECT_TIMEOUT_SECONDS,
            cancellable,
            (_obj, res) => {
                try {
                    resolve(ECal.Client.connect_finish(res));
                } catch (err) {
                    reject(err);
                }
            }
        );
    });
}

function createEventObject(client, component, ECal, cancellable) {
    return new Promise((resolve, reject) => {
        client.create_object(component, ECal.OperationFlags.NONE, cancellable, (obj, res) => {
            try {
                const [, uid] = obj.create_object_finish(res);
                resolve(uid);
            } catch (err) {
                reject(err);
            }
        });
    });
}

function modifyEventObject(client, component, ECal, cancellable) {
    return new Promise((resolve, reject) => {
        client.modify_object(component, ECal.ObjModType.THIS, ECal.OperationFlags.NONE, cancellable, (obj, res) => {
            try {
                resolve(obj.modify_object_finish(res));
            } catch (err) {
                reject(err);
            }
        });
    });
}

function removeEventObject(client, uid, ECal, cancellable) {
    return new Promise((resolve, reject) => {
        client.remove_object(uid, null, ECal.ObjModType.THIS, ECal.OperationFlags.NONE, cancellable, (obj, res) => {
            try {
                resolve(obj.remove_object_finish(res));
            } catch (err) {
                reject(err);
            }
        });
    });
}

function buildVEventComponent(ICalGLib, payload) {
    const comp = ICalGLib.Component.new_vevent();
    comp.set_uid(payload.uid);
    comp.set_summary(payload.summary);
    comp.set_description(payload.description);
    comp.set_dtstart(ICalGLib.Time.new_from_string(payload.dtStart));
    comp.set_dtend(ICalGLib.Time.new_from_string(payload.dtEnd));
    return comp;
}

/**
 * Shared UI-free async Evolution Data Server adapter for GNOME Calendar sync.
 * Safe to import from both GNOME Shell (todoIndicator.js) and GTK4 (prefs.js).
 */
export class EdsCalendarService {
    constructor() {
        this._destroyed = false;
        this._cancellable = new Gio.Cancellable();
        this._registry = null;
        this._clients = new Map();
        this._queue = Promise.resolve();
    }

    _enqueue(fn) {
        if (this._destroyed)
            return Promise.resolve({ ok: true, cancelled: true });

        const run = async () => {
            if (this._destroyed)
                return { ok: true, cancelled: true };
            try {
                return await fn();
            } catch (err) {
                if (this._destroyed)
                    return { ok: true, cancelled: true };
                return { ok: false, error: errorMessage(err) };
            }
        };

        const next = this._queue.then(run, run);
        this._queue = next.catch(() => {});
        return next;
    }

    async _ensureRegistry() {
        const mods = await loadEdsModules();
        if (!this._registry)
            this._registry = await createSourceRegistry(mods.EDataServer, this._cancellable);
        return { ...mods, registry: this._registry };
    }

    _collectUsedTodoColors(registry, EDataServer) {
        const usedColors = [];
        const sources = registry.list_sources(EDataServer.SOURCE_EXTENSION_CALENDAR) ?? [];
        for (const source of sources) {
            const uid = source.get_uid() ?? '';
            if (!uid.startsWith(CALENDAR_SOURCE_UID_PREFIX))
                continue;
            const calExt = source.get_extension(EDataServer.SOURCE_EXTENSION_CALENDAR);
            const color = calExt?.get_color?.();
            if (color)
                usedColors.push(color);
        }
        return usedColors;
    }

    async _ensureCollectionCalendar(collection, { EDataServer, registry }) {
        const calUid = getCalendarSourceUid(collection.id);
        let source = registry.ref_source(calUid);
        if (source)
            return source;

        const usedColors = this._collectUsedTodoColors(registry, EDataServer);
        source = EDataServer.Source.new_with_uid(calUid, null);
        source.set_parent('local-stub');
        source.set_display_name(getCalendarDisplayName(collection.name));
        const calExt = source.get_extension(EDataServer.SOURCE_EXTENSION_CALENDAR);
        calExt.set_backend_name('local');
        calExt.set_color(pickDefaultCalendarColor(collection.id, usedColors));
        calExt.set_selected(true);

        await commitSource(registry, source, this._cancellable);

        const committed = registry.ref_source(calUid);
        return committed ?? source;
    }

    async _getClient(collectionId, source, ECal) {
        const cached = this._clients.get(collectionId);
        if (cached)
            return { client: cached, fromCache: true };
        const client = await connectCalClient(ECal, source, this._cancellable);
        if (!this._destroyed)
            this._clients.set(collectionId, client);
        return { client, fromCache: false };
    }

    async _withClientRetry(collectionId, getSource, runOp) {
        const attempt = async allowRetry => {
            const source = await getSource();
            if (!source) {
                this._clients.delete(collectionId);
                return;
            }
            const { client, fromCache } = await this._getClient(collectionId, source, this._lastECal);
            try {
                await runOp(client);
            } catch (err) {
                if (!this._destroyed && allowRetry && fromCache) {
                    this._clients.delete(collectionId);
                    await attempt(false);
                    return;
                }
                throw err;
            }
        };
        await attempt(true);
    }

    async _upsertEventInternal(collection, payload, ctx) {
        this._lastECal = ctx.ECal;
        const component = buildVEventComponent(ctx.ICalGLib, payload);
        await this._withClientRetry(
            collection.id,
            () => this._ensureCollectionCalendar(collection, ctx),
            async client => {
                try {
                    await modifyEventObject(client, component, ctx.ECal, this._cancellable);
                } catch (err) {
                    if (!isNotFoundError(err, ctx.ECal))
                        throw err;
                    await createEventObject(client, component, ctx.ECal, this._cancellable);
                }
            }
        );
    }

    upsertEvent(collection, payload) {
        return this._enqueue(async () => {
            const ctx = await this._ensureRegistry();
            await this._upsertEventInternal(collection, payload, ctx);
            return { ok: true };
        });
    }

    deleteEvent(collectionId, eventUid) {
        return this._enqueue(async () => {
            const ctx = await this._ensureRegistry();
            this._lastECal = ctx.ECal;
            const calUid = getCalendarSourceUid(collectionId);
            await this._withClientRetry(
                collectionId,
                () => ctx.registry.ref_source(calUid),
                async client => {
                    try {
                        await removeEventObject(client, eventUid, ctx.ECal, this._cancellable);
                    } catch (err) {
                        if (!isNotFoundError(err, ctx.ECal))
                            throw err;
                    }
                }
            );
            return { ok: true };
        });
    }

    renameCalendar(collectionId, newCollectionName) {
        return this._enqueue(async () => {
            const ctx = await this._ensureRegistry();
            const calUid = getCalendarSourceUid(collectionId);
            const source = ctx.registry.ref_source(calUid);
            if (!source)
                return { ok: true };
            source.set_display_name(getCalendarDisplayName(newCollectionName));
            await writeSource(source, this._cancellable);
            return { ok: true };
        });
    }

    removeCalendar(collectionId) {
        return this._enqueue(async () => {
            const ctx = await this._ensureRegistry();
            const calUid = getCalendarSourceUid(collectionId);
            const source = ctx.registry.ref_source(calUid);
            this._clients.delete(collectionId);
            if (!source)
                return { ok: true };
            await removeSource(source, this._cancellable);
            return { ok: true };
        });
    }

    reconcileCollection(collection, items) {
        return this._enqueue(async () => {
            const syncable = (Array.isArray(items) ? items : []).filter(shouldSyncItem);
            if (syncable.length === 0)
                return { ok: true };
            const ctx = await this._ensureRegistry();
            for (const item of syncable)
                await this._upsertEventInternal(collection, buildEventPayload(item), ctx);
            return { ok: true };
        });
    }

    destroy() {
        this._destroyed = true;
        this._cancellable.cancel();
        this._clients.clear();
        this._registry = null;
    }
}
