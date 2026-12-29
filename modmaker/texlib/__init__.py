"""Drop-in texture libraries (1.7.6 texlib).

One library (manifest) per category, each category feeding one game slot. Everything here is additive: a design
without a ``texlib-<slot>`` key never reaches this package at export, so existing designs export byte for byte.

Modules:
- ``effects``: the registries (slots = where a texture goes in the pack, categories = the libraries).
- ``manifest``: the manifest / index schema, validation with plain-sentence problems.
- ``sources``: a local folder, a server (https, allowlisted, sha256 checked, cached), the user's own uploads.
- ``catalog``: search, tags and paging over thousands of entries.
- ``pipeline``: any PNG -> the slot's game texture (size, padding, channel, bleed, BC7 + every mip).
- ``export``: the pack edit (texture install, frame pin, tint + opacity on the colour keys).
- ``bridge``: the one page call (``texlib``) the picker uses.
"""
