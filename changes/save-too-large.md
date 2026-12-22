### Fixed

- **A save too big to store is always told so.** The save server used to cut the
  connection as it answered, so the page could see a failed request instead of
  the reason. It now takes the whole request, drops it, and then answers.
