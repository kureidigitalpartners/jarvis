export async function copyResult(element) {
  try {
    await navigator.clipboard.writeText(element.textContent);
    return "Ergebnis kopiert.";
  } catch {
    const selection = getSelection();
    if (!selection) return "Der Browser konnte den Text nicht kopieren.";
    const range = document.createRange();
    range.selectNodeContents(element);
    selection.removeAllRanges();
    selection.addRange(range);
    return "Ergebnis markiert. Du kannst es jetzt kopieren.";
  }
}
