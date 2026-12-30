(() => {
  if (document.getElementById("remot-floating-pill")) return;

  const btn = document.createElement("a");
  btn.id = "remot-floating-pill";
  btn.href = "https://remot-app.vercel.app/dashboard";
  btn.target = "_blank";
  btn.rel = "noopener noreferrer";
  btn.title = "Open remot dashboard";
  btn.innerHTML = 'r<span style="color:#d4f35e">.</span>';

  Object.assign(btn.style, {
    position: "fixed",
    right: "18px",
    bottom: "18px",
    zIndex: "2147483640",
    width: "36px",
    height: "36px",
    borderRadius: "11px",
    background: "#18181b",
    color: "#ffffff",
    border: "1px solid rgba(255,255,255,0.16)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    fontWeight: "800",
    fontSize: "17px",
    textDecoration: "none",
    boxShadow: "0 8px 24px rgba(0,0,0,0.28)",
    opacity: "0.78",
    transition: "transform 160ms ease, opacity 160ms ease",
  });

  btn.addEventListener("mouseenter", () => {
    btn.style.opacity = "1";
    btn.style.transform = "translateY(-2px) scale(1.04)";
  });
  btn.addEventListener("mouseleave", () => {
    btn.style.opacity = "0.78";
    btn.style.transform = "none";
  });

  document.body.appendChild(btn);
})();
