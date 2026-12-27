# Adaptive profiles

A profile says: *when all of this is true, use that theme*. Create profiles in Studio with **CHROMATIC: Manage Adaptive Profiles**, or in the `chromatic.adapt.profiles` setting.

Profiles need two switches on: **automatic switching** (`chromatic.enabled`) and **adaptive switching** (`chromatic.adapt.enabled`).

## Which theme wins

1. Excluded files and ignored languages keep the current theme.
2. File rules.
3. Adaptive profiles, from top to bottom. The first match is used.
4. Your custom theme for the language.
5. The bundled theme for the language.

Languages missing from `chromatic.enabledLanguages` are not switched by profiles. A pinned theme stays until you unpin it.

## Conditions

Every condition you fill in must match. Within one condition, any value is enough.

| Condition | Matches | Notes |
| --- | --- | --- |
| Languages | VS Code language IDs, such as `python` | |
| Projects | A workspace folder, or `label:<name>` | Set `chromatic.adapt.projectLabel` in a folder to share a profile between machines. |
| Branches | Glob patterns | `*` stays within one part of the name; `**` crosses `/`. `release/*` matches `release/1.2`, not `release/1.2/fix`. |
| Schedule | Local days and times | The end is exclusive. A window that ends before it starts continues into the next day, so Friday 22:00–02:00 includes Saturday 01:59. 00:00 to 00:00 means all day. |
| Activity | Active or inactive | Inactive after `chromatic.adapt.idleMinutes` without editor activity. Only activity in VS Code counts. |
| Host appearance | Light, dark or high contrast | The last VS Code theme that CHROMATIC did not apply. This is not your operating system's setting. |

A profile without conditions is ignored unless you choose **Match every file**.

If CHROMATIC cannot determine something, conditions on it do not match. Examples are a detached HEAD, a file outside every repository, or a missing Git extension.

## Actions

- **A theme**, bundled or your own, with an optional variant.
- **A variant only**, which keeps the theme you would normally get and changes it to Mist, Dusk or Deep.

A profile whose custom theme was deleted is skipped, and Studio shows a warning.

## Example

```json
"chromatic.adapt.profiles": [
  {
    "id": "hotfix",
    "name": "Hotfix alert",
    "enabled": true,
    "conditions": { "branches": ["hotfix/*"] },
    "action": { "type": "theme", "theme": { "kind": "bundled", "familyId": "crimson" }, "variant": "Deep" }
  },
  {
    "id": "nights",
    "name": "Late evenings",
    "enabled": true,
    "conditions": { "schedules": [{ "days": [0, 1, 2, 3, 4, 5, 6], "startMinute": 1320, "endMinute": 360 }] },
    "action": { "type": "variant", "variant": "Deep" }
  }
]
```

Days run from 0 (Sunday) to 6. Minutes count from midnight.

If a workspace defines `chromatic.adapt.profiles`, that list replaces your user list, and Studio edits the workspace list.

## Finding out why

**CHROMATIC: Explain Active Theme** lists each rule that was considered and why it did or did not apply. **Test your profiles** in Studio does the same for any language, path, branch and time, without changing your theme.

## Privacy

Everything is evaluated locally. CHROMATIC sends nothing, stores no activity history and does not record what you type.
