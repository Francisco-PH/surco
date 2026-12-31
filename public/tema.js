// Aplica el tema antes de pintar para evitar un destello. La preferencia real vive en IndexedDB.
;(function () {
  var pref = 'system'
  try {
    pref = localStorage.getItem('surco:tema') || 'system'
  } catch {
    /* modo privado: se usa el tema del sistema */
  }
  var dark = pref === 'dark' || (pref === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
})()
