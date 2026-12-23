// Services journey: scroll position drives one house through six services.
document.addEventListener('DOMContentLoaded', () => {
    const journey = document.querySelector('.journey');
    if (!journey || !CSS.supports('width', '1cqw')) return;

    const $ = selector => journey.querySelector(selector);
    const $$ = selector => [...journey.querySelectorAll(selector)];

    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    const COUNT = 6;

    const house = $('#house');
    const lines = $('.lines');
    const strokes = $$('.outline path');
    const outline = $('.outline');
    const day = $('.day');
    const night = $('.night');
    const scan = $('.scan');
    const room = $('#room');
    const roomDark = $('.room-dark');
    const films = $$('.film');
    const filmBars = $('.film-bars');
    const tour = $('#tour');
    const views = $$('.view');
    const controls = $('#tourControls');
    const marker = $('#tourMarker');
    const label = $('#tourLabel');
    const readout = $('#readout');
    const chapters = $$('.chapter');
    const bars = $$('#timeline button');

    journey.classList.add('is-live');

    const clamp = (n, low = 0, high = 1) => Math.min(high, Math.max(low, n));
    // Progress of n between two points, as 0 to 1
    const span = (n, from, to) => clamp((n - from) / (to - from));
    const ease = n => n * n * (3 - 2 * n);

    const fade = (element, amount) => {
        element.style.opacity = amount;
        element.style.visibility = amount > 0.001 ? 'visible' : 'hidden';
    };
    const setText = (element, text) => {
        if (element.textContent !== text) element.textContent = text;
    };

    // ----- Drawing the scene for a position between 0 and 6 -----
    let active = -1;

    const draw = p => {
        const still = calm.matches;

        // 1. The outline draws itself, then the pencil detail appears
        strokes.forEach((path, i) => {
            const start = -0.45 + (i / strokes.length) * 0.8;
            const drawn = ease(span(p, start, start + 0.2));
            path.style.strokeDashoffset = 1 - drawn;
            path.style.visibility = drawn > 0 ? 'visible' : 'hidden';
        });
        lines.style.opacity = ease(span(p, 0.5, 0.8));

        // 2. The render sweeps across the drawing
        const swept = ease(span(p, 1.05, 1.7));
        day.style.clipPath = `inset(0 ${(1 - swept) * 100}% 0 0)`;
        scan.style.left = `${swept * 100}%`;
        scan.style.opacity = swept > 0 && swept < 1 ? 1 : 0;
        outline.style.opacity = 1 - span(p, 1.7, 1.75);

        // 3. Afternoon turns to night
        const dusk = ease(span(p, 2.08, 2.75));
        fade(night, dusk);

        // 4. Through the front door, and daylight fills the room
        const enter = ease(span(p, 3, 3.32));
        house.style.transform = still ? 'none' : `scale(${1 + enter * enter * 8})`;
        fade(house, 1 - span(p, 3.24, 3.36));
        const inside = span(p, 3.18, 3.32);
        fade(room, inside * (1 - span(p, 4.0, 4.1)));
        roomDark.style.opacity = 1 - ease(span(p, 3.36, 3.82));
        room.style.transform = still ? 'none' : `scale(${1.16 - 0.14 * span(p, 3.18, 4)})`;

        // 5. Three moving camera shots
        const shot = clamp((p - 4) * 3, 0, 2.999);
        films.forEach((film, i) => {
            const time = (p - 4) * 3 - i;
            const visible = i === 0 ? span(p, 4, 4.1) : span(time, 0, 0.22);
            fade(film, p < 5.12 ? visible : 0);
            const drift = clamp(time, 0, 1.2) - 0.5;
            film.style.transform = still
                ? 'none'
                : `scale(${1.2 - 0.05 * drift}) translateX(${(i % 2 ? 6 : -6) * drift}%)`;
        });
        filmBars.style.opacity = span(p, 4, 4.1) * (1 - span(p, 4.96, 5.06));

        // 6. The visitor takes over
        fade(tour, span(p, 4.98, 5.1));
        const touring = p > 5.04;
        controls.style.opacity = touring ? 1 : 0;
        controls.style.visibility = touring ? 'visible' : 'hidden';

        if (p >= 2 && p < 3) {
            const minutes = Math.round((15 * 60 + dusk * 330) / 5) * 5;
            setText(readout, `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`);
        } else if (p >= 3.32 && p < 4) {
            setText(readout, 'Reference interior');
        } else if (p >= 4 && p < 5) {
            setText(readout, `Shot ${Math.floor(shot) + 1} of 3`);
        } else {
            setText(readout, '');
        }

        // Text and timeline
        const current = clamp(Math.floor(p), 0, COUNT - 1);
        bars.forEach((bar, i) => bar.style.setProperty('--fill', clamp(p - i)));
        if (current !== active) {
            active = current;
            chapters.forEach((chapter, i) => chapter.classList.toggle('is-active', i === current));
            bars.forEach((bar, i) => {
                if (i === current) bar.setAttribute('aria-current', 'step');
                else bar.removeAttribute('aria-current');
            });
        }
    };

    // ----- Following the scroll, slightly smoothed -----
    const range = () => journey.offsetHeight - window.innerHeight;
    // Starts slightly below zero so the drawing is under way as it scrolls in
    const target = () =>
        clamp(-journey.getBoundingClientRect().top / range() * COUNT, -0.5, COUNT);

    let position = target();
    let frame = 0;

    const step = () => {
        const goal = target();
        const gap = goal - position;
        position = calm.matches || Math.abs(gap) < 0.0015 ? goal : position + gap * 0.16;
        draw(position);
        frame = position === goal ? 0 : requestAnimationFrame(step);
    };
    const wake = () => {
        if (!frame) frame = requestAnimationFrame(step);
    };

    window.addEventListener('scroll', wake, { passive: true });
    window.addEventListener('resize', wake);

    bars.forEach((bar, i) => {
        bar.addEventListener('click', () => {
            // Land where that service's animation has finished
            const top = journey.getBoundingClientRect().top + window.scrollY;
            window.scrollTo({
                top: top + ((i + 0.93) / COUNT) * range(),
                behavior: calm.matches ? 'instant' : 'smooth'
            });
        });
    });

    // ----- Walking around the house -----
    const names = ['Front', 'Terrace corner', 'Garden side', 'Back porch'];
    // Where each picture was taken from on the small floor plan
    const spots = [[60, 88], [112, 76], [112, 6], [8, 6]];
    let angle = 0;
    let turning = 0;

    const drawTour = () => {
        const n = views.length;
        const at = ((angle % n) + n) % n;

        views.forEach((view, i) => {
            let away = i - at;
            if (away > n / 2) away -= n;
            if (away < -n / 2) away += n;
            const near = clamp(1 - Math.abs(away));
            // The closest view stays solid underneath while the next fades in
            view.style.opacity = Math.abs(away) <= 0.5 ? 1 : ease(near) * 2;
            view.style.zIndex = Math.abs(away) <= 0.5 ? 1 : 2;
            view.style.visibility = near > 0 ? 'visible' : 'hidden';
            view.style.transform = calm.matches ? 'none' : `scale(1.16) translateX(${clamp(away, -1, 1) * 7}%)`;
        });

        const from = Math.floor(at);
        const part = at - from;
        const a = spots[from];
        const b = spots[(from + 1) % n];
        const x = a[0] + (b[0] - a[0]) * part;
        const y = a[1] + (b[1] - a[1]) * part;
        const facing = Math.atan2(44 - y, 60 - x) * 180 / Math.PI + 90;
        marker.setAttribute('transform', `translate(${x} ${y}) rotate(${facing})`);

        setText(label, names[Math.round(at) % n]);
    };

    const turnTo = goal => {
        cancelAnimationFrame(turning);
        const move = () => {
            const gap = goal - angle;
            angle = calm.matches || Math.abs(gap) < 0.004 ? goal : angle + gap * 0.14;
            drawTour();
            if (angle !== goal) turning = requestAnimationFrame(move);
        };
        move();
    };

    let goal = 0;
    controls.addEventListener('click', event => {
        const button = event.target.closest('[data-turn]');
        if (button) turnTo(goal = goal + Number(button.dataset.turn));
    });

    let drag = null;
    tour.addEventListener('pointerdown', event => {
        cancelAnimationFrame(turning);
        drag = { x: event.clientX, angle };
        tour.setPointerCapture(event.pointerId);
        tour.classList.add('is-dragging');
    });
    tour.addEventListener('pointermove', event => {
        if (!drag) return;
        const reach = Math.min(520, window.innerWidth * 0.7);
        angle = drag.angle - (event.clientX - drag.x) / reach;
        drawTour();
    });
    const release = () => {
        if (!drag) return;
        // A short, deliberate drag is enough to reach the next view
        const moved = angle - drag.angle;
        goal = Math.abs(moved) > 0.15
            ? (moved > 0 ? Math.ceil(angle - 0.15) : Math.floor(angle + 0.15))
            : Math.round(drag.angle);
        drag = null;
        tour.classList.remove('is-dragging');
        turnTo(goal);
    };
    tour.addEventListener('pointerup', release);
    tour.addEventListener('pointercancel', release);

    drawTour();
    draw(position);
});
