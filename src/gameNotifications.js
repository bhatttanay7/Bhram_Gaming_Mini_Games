export function gameToast(message, tone = 'info') {
  window.dispatchEvent(new CustomEvent('bhram:game-toast', { detail: { message, tone } }))
}

export function gameSwal({ title, text, icon = 'success', confirmText = 'Continue' }) {
  const won = icon === 'success' && (/\b(?:win|wins|won|beat|solved)\b/i.test(title) || /all pairs matched/i.test(title))
  if (won) window.dispatchEvent(new CustomEvent('bhram:game-win'))
  window.dispatchEvent(new CustomEvent('bhram:game-swal', { detail: { title, text, icon, confirmText } }))
}
