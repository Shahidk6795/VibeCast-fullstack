export const showToast = (message, type = "info") => {
  window.dispatchEvent(new CustomEvent("vibecast:toast", { detail: { message, type } }));
};