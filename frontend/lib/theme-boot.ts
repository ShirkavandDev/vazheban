/** Theme lives on <html data-theme> (absent = follow the OS) and in localStorage. */
export const THEME_KEY = "vb-theme";

/** Runs in <head> before paint so a saved theme never flashes the wrong colours. */
export const themeBootScript = `try{var t=localStorage.getItem("${THEME_KEY}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;
