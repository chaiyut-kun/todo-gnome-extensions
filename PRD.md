_Purpose:_ This Product Requirements Document (PRD) outlines the planned features, functionality, design specifications, user stories, and any technical or business constraints for the product. It acts as a communication bridge between business stakeholders and the development team.

## 1\. Overview

**Product Name:** Gnome-Extension simple To-Do

**Prepared By:** chaiyut-kun

**Date:** 2026-12-09 22:58

**Version:** 1.0.0

## 2\. Objective

a Simple To-do list gnome extension for linux (based on Fedora 44 workstation)
focus To-do management

## 3\. Stakeholders

| Name        | Role               | Contact                |
| ----------- | ------------------ | ---------------------- |
| chaiyut-kun | PO & SWE (wannabe) | <chwork28@hotmail.com> |

## 4\. Features

### Feature: CRUD To-do card list

**Description:** Create: To-do card with title.
Edit: `title`, `sub-task`, `To-do status`, `priority`.
Show (Read): card list group by status default.
Delete: To-do card (with undo action)

**Priority:** {Critical}

**Status:** {status}

{/features}

## 5\. User Stories

- as a User, i want to create To-do card by click `new` or use key `n`, then edit `title`, `sub-task`, `To-do status`.
- as a user i want to drag todo list to `status group` for change status or click key that show as `downArrow` to next status or `upArrow` to previous status. so i can manage todo status
- as a user i want to checkbox to make it `Done` or uncheck to go previous status. So i can easily tracking todo status.
- as a user i want to use it as extension that show on top of bar on the right side, so i don't need to open apps windows.
- as a user i want to add sub-task inside todo each task and show as toggle list. so i can list detail of task easily.

**Acceptance Criteria:**

- Card show correctly Title other properties.
- todo can management status, edit and checkbox to make done.
- todo can drag between status.
- todo can add sub-task and show as toggle list correctly.

## 6\. Technical Requirements

- Fast UI Response
- Save on local file (not target file format now)
- AI Agent can works with this apps
- based on Fedora 44 workstation (GNOME: wayland)

## 7\. Business Requirements

- {requirement}

## 8\. Constraints

- works on low spec computer

## 9\. Assumptions

- {assumption}

## 10\. Out of Scope

- Image included
- File included
-

## 11\. Appendix

This document template includes dynamic placeholders for automated document generation with [Documentero.com](https://documentero.com/). **Word Template - Free download**

[![](https://documentero.com/templates/thumbs/project-management/milestone-tracker_preview.png)](https://documentero.com/templates/project-management/document/milestone-tracker/)

[![](https://documentero.com/templates/thumbs/project-management/team-meeting-recap_preview.png)](https://documentero.com/templates/project-management/document/team-meeting-recap/)

[![](https://documentero.com/templates/thumbs/project-management/project-resource-plan_preview.png)](https://documentero.com/templates/project-management/document/project-resource-plan/)

[![](https://documentero.com/templates/thumbs/project-management/lessons-learned-report_preview.png)](https://documentero.com/templates/project-management/document/lessons-learned-report/)
