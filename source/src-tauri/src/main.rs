// Rocket Day desktop entry point. The React/TypeScript frontend (built to ../dist)
// owns the entire application; this shell just gives it a native window, a system
// tray presence, a global quick-capture shortcut, and native notifications.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows_subsystem")]

fn main() {
    rocket_day_lib::run();
}
