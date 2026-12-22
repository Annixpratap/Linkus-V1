# 0068 One catalog action per assessment version

Accepted for local use on 2026-12-14.

The combined start or resume button stayed available alongside a completed result link. That suggested a second attempt was possible and added an unnecessary keyboard stop.

Use the existing version-specific status. A new quiz submits the server action, an open attempt links to the attempt page and a completed attempt links directly to its result. The attempt page still checks ownership and deadlines and redirects to a result if the attempt ended meanwhile. The server and database still enforce one attempt per version.

Give every action and history link an accessible name containing the assessment title and version. Keep points in the history result name. Repeated generic link names would be difficult to distinguish when navigating a list of links.
