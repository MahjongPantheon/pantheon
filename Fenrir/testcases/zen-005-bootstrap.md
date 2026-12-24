# ZEN-005: Early Zen loading policy

In `tests/skadi-zen.spec.ts`, enable Zen before navigation and hold the application entry module.
The HTML root already reports Zen enabled, the bootstrap spinner has no CSS animation, and the
application canvas has not been created. Release the module and wait for login. The image cache
contains no café, selected backgrounds or character artwork; no café/background image requests occur.
