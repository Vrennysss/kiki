// Тема применяется до отрисовки, чтобы не мигала. Отдельным файлом, а не inline: так работает строгая политика CSP (script-src 'self').
try {
  var t = localStorage.getItem('kiki-theme')
  if (t === 'dark' || t === 'light') document.documentElement.dataset.theme = t
  var b = localStorage.getItem('kiki-bg')
  var style = 'harmony'
  if (b) { try { style = JSON.parse(b).style || 'harmony' } catch (e2) {} }
  if (style !== 'none') document.documentElement.dataset.bgActive = 'true'
  var ba = localStorage.getItem('kiki-bg-anim')
  document.documentElement.dataset.bgAnim = ba === 'on' || ba === 'true' ? 'on' : 'off'
  var dm = localStorage.getItem('kiki-dm')
  document.documentElement.dataset.dm = dm === 'off' || dm === 'low' || dm === 'high' ? dm : 'high'
} catch (e) {}
