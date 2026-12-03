// Applies the saved theme before the app renders, so there is no light/dark flash.
// Loaded as an external file because the CSP forbids inline scripts.
;(function () {
  try {
    var saved = localStorage.getItem('lc-theme')
    var preference = saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'light'
    var dark =
      preference === 'dark' ||
      (preference === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  } catch (e) {
    document.documentElement.dataset.theme = 'light'
  }
})()
