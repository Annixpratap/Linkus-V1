# 0067 Preserve catalog typing and keyboard focus

Accepted for synthetic local use on 2026-12-14.

Binding the search field directly to router state lost characters when the user typed faster than navigation updates. The domain reset token also erased the literal query "all". Keep the URL as the filter source and let the browser handle typing. Apply navigation changes to the field only when the rendered query matches the current address. This avoids delaying input or changing pagination links.

Clear both filters in a single history update and focus the search field when the reset button disappears. Announce result counts politely. Give catalog controls local scroll clearance for the header and wrapped label. A global scroll offset could disturb the quiz timer and other layouts.
