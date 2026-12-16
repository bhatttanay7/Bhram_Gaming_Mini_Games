export function gameToast(message, tone = 'info') {
  window.dispatchEvent(new CustomEvent('bhram:game-toast', { detail: { message, tone } }))
}

export function gameSwal({ title, text, icon = 'success', confirmText = 'Continue' }) {
  window.dispatchEvent(new CustomEvent('bhram:game-swal', { detail: { title, text, icon, confirmText } }))
}
