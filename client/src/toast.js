// Plain DOM methods on purpose: toasts live outside the React tree.
export function toast(message, kind = 'info') {
  let box = document.querySelector('.toasts');
  if (!box) {
    box = document.createElement('div');
    box.className = 'toasts';
    box.setAttribute('role', 'status');
    document.body.appendChild(box);
  }
  const item = document.createElement('div');
  item.classList.add('toast', `toast-${kind}`);
  item.textContent = message; // textContent, never innerHTML: user text cannot inject markup
  item.addEventListener('click', () => item.remove());
  box.appendChild(item);
  setTimeout(() => item.remove(), 4500);
}
