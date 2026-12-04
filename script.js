// Typing effect in the terminal: edit these lines to change what it types
const lines = [
  "Leo: student, coder, builder.",
  "learning AI + GitHub.",
  "building something new every week.",
];

const typed = document.getElementById("typed");
let line = 0;
let char = 0;
let deleting = false;

function tick() {
  const current = lines[line];
  if (!deleting) {
    char++;
    typed.textContent = current.slice(0, char);
    if (char === current.length) {
      deleting = true;
      return setTimeout(tick, 1800); // pause before deleting
    }
  } else {
    char--;
    typed.textContent = current.slice(0, char);
    if (char === 0) {
      deleting = false;
      line = (line + 1) % lines.length;
    }
  }
  setTimeout(tick, deleting ? 35 : 70);
}
tick();

// Fade sections in as you scroll down to them
const observer = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) entry.target.classList.add("visible");
  });
}, { threshold: 0.15 });

document.querySelectorAll(".section").forEach((el) => {
  el.classList.add("reveal");
  observer.observe(el);
});
