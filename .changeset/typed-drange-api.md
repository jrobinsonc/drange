---
'drange': minor
---

Added the missing parameter, return and property types to `DRange`. Arguments of the wrong type now raise a `TypeError`, including `null` or non-integral values passed to `index()` or `indexOf()`. Subclasses that override these methods or properties must declare compatible types.
