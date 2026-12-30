const scene = document.getElementById("scene");
const bg = document.getElementById("bg");
const shade = document.getElementById("shade");
const caption = document.getElementById("caption");
const welcome = document.getElementById("welcome");
const header = document.querySelector("header");


const views = ["home", "applicants", "student-login", "teacher-login", "student-portal", "teacher-portal"];


function fade(start, end, p) {
    let x = (p - start) / (end - start);
    x = Math.min(1, Math.max(0, x));
    return x * x * (3 - 2 * x);
}

function update() {

    if (!scene.offsetParent) {
        header.classList.remove("hidden");
        return;
    }
    const rect = scene.getBoundingClientRect();
    const span = scene.offsetHeight - window.innerHeight;
    const progress = Math.min(1, Math.max(0, -rect.top / span));

    bg.style.transform = "scale(" + (1 + Math.pow(progress, 1.6) * 5.5) + ")";
    shade.style.opacity = fade(0.35, 0.7, progress);
    caption.style.opacity = 1 - fade(0.03, 0.2, progress);
    welcome.style.opacity = fade(0.6, 0.8, progress);

    header.classList.toggle("hidden", progress < 1);
}


function route() {
    let h = (location.hash || "#home").slice(1);
    if (!views.includes(h)) h = "home";


    if (window.guard) {
        const allowed = window.guard(h);
        if (allowed !== h) {
            h = allowed;
            location.replace("#" + h);
        }
    }

    views.forEach(function (v) {
        document.getElementById("v-" + v).classList.toggle("on", v === h);
    });
    document.querySelectorAll("nav a").forEach(function (a) {
        a.toggleAttribute("aria-current", a.dataset.n === h);
    });
    document.body.classList.toggle("auth", /-login$/.test(h));

    if (window.afterRoute) window.afterRoute(h);
    window.scrollTo(0, 0);
    update();
}

window.addEventListener("scroll", update);
window.addEventListener("resize", update);
window.addEventListener("hashchange", route);
route();
