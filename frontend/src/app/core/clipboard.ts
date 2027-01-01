/** The clipboard API only exists over https or on localhost, and a server in the hotel's own network usually has neither. */
export async function copyText(text: string) {
  if (window.isSecureContext) return navigator.clipboard.writeText(text);
  const area = document.createElement('textarea');
  area.value = text;
  // Inside an open <dialog> nothing outside it can take the focus.
  (document.querySelector('dialog[open]') ?? document.body).append(area);
  area.select();
  document.execCommand('copy');
  area.remove();
}
