// About page: the lens over the drawing, and the walkable floor plan.
document.addEventListener('DOMContentLoaded', () => {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

    // ===== THE LENS =====
    const lens = document.getElementById('lens');
    const picture = document.getElementById('lensPicture');
    const toggle = document.getElementById('lensToggle');

    if (lens && picture && toggle) {
        const at = { x: 0.58, y: 0.46, r: 0 };
        const goal = { x: 0.58, y: 0.46 };
        let guided = false;
        let full = false;
        let seen = true;
        let frame = 0;

        const baseRadius = () => (window.innerWidth <= 850 ? 92 : 150);

        const paint = () => {
            picture.style.setProperty('--x', `${at.x * picture.clientWidth}px`);
            picture.style.setProperty('--y', `${at.y * picture.clientHeight}px`);
            picture.style.setProperty('--r', `${at.r}px`);
        };

        const tick = time => {
            frame = 0;
            // Until the visitor takes over, the lens wanders across the house
            if (!guided && !calm.matches) {
                goal.x = 0.6 + Math.sin(time / 2300) * 0.24;
                goal.y = 0.46 + Math.sin(time / 1500) * 0.2;
            }

            const size = full
                ? Math.hypot(picture.clientWidth, picture.clientHeight)
                : baseRadius();
            const pace = calm.matches ? 1 : 0.13;

            at.x += (goal.x - at.x) * pace;
            at.y += (goal.y - at.y) * pace;
            at.r += (size - at.r) * (calm.matches ? 1 : 0.07);
            paint();

            const settled =
                Math.abs(goal.x - at.x) + Math.abs(goal.y - at.y) < 0.0005 &&
                Math.abs(size - at.r) < 0.5;

            if (seen && (!settled || (!guided && !calm.matches))) wake();
        };
        const wake = () => {
            if (!frame) frame = requestAnimationFrame(tick);
        };

        const follow = event => {
            const box = picture.getBoundingClientRect();
            guided = true;
            goal.x = (event.clientX - box.left) / box.width;
            goal.y = (event.clientY - box.top) / box.height;
            wake();
        };
        lens.addEventListener('pointermove', follow);
        picture.addEventListener('pointerdown', follow);

        toggle.addEventListener('click', () => {
            full = !full;
            toggle.setAttribute('aria-pressed', String(full));
            toggle.textContent = full ? 'Back to the drawing' : 'Show the finished house';
            wake();
        });

        // Rest while the picture is off screen
        new IntersectionObserver(([entry]) => {
            seen = entry.isIntersecting;
            if (seen) wake();
        }).observe(lens);

        window.addEventListener('resize', wake);
        wake();
    }

    // ===== THE FLOOR PLAN =====
    const house = document.getElementById('story');
    const walker = document.getElementById('walker');
    const prints = document.getElementById('footprints');
    const nextButton = document.getElementById('nextRoom');

    if (!house || !walker || !prints || !nextButton) return;

    house.classList.add('is-open');

    // Where to stand in each room, and the doorway that leads to it.
    // Every doorway opens onto the hall, which runs along x = 500.
    const HALL = 500;
    const rooms = {
        hall: { stand: [HALL, 330] },
        studio: { stand: [860, 185], door: [600, 170] },
        kitchen: { stand: [140, 250], door: [400, 170] },
        living: { stand: [345, 500], door: [400, 465] },
        terrace: { stand: [780, 500], door: [600, 465] }
    };
    const order = Object.keys(rooms);
    const shapes = [...house.querySelectorAll('.rooms rect')];
    const buttons = [...house.querySelectorAll('#roomButtons button')];
    const texts = [...house.querySelectorAll('.room-text')];

    let place = [HALL, 575];
    let current = null;     // room whose text is showing
    let inside = 'hall';    // room the figure is physically in
    let walk = 0;

    const stand = (x, y, angle) => {
        place = [x, y];
        walker.setAttribute('transform', `translate(${x} ${y}) rotate(${angle})`);
    };

    // Doorways to pass between where the figure is now and the chosen room
    const route = name => {
        const points = [];
        if (inside !== name) {
            const leave = rooms[inside].door;
            const enter = rooms[name].door;
            if (leave) points.push(leave, [HALL, leave[1]]);
            if (enter) points.push([HALL, enter[1]], enter);
        }
        points.push(rooms[name].stand);
        return points;
    };

    const roomAt = (x, y) => {
        if (x > 400 && x < 600) return 'hall';
        if (x <= 400) return y < 300 ? 'kitchen' : 'living';
        return y < 320 ? 'studio' : 'terrace';
    };

    const footprint = (x, y, angle, side) => {
        const print = document.createElementNS('http://www.w3.org/2000/svg', 'ellipse');
        print.setAttribute('rx', 3);
        print.setAttribute('ry', 6);
        print.setAttribute('transform', `translate(${x} ${y}) rotate(${angle}) translate(${side * 7} 0)`);
        print.addEventListener('animationend', () => print.remove());
        prints.append(print);
    };

    const walkTo = name => {
        cancelAnimationFrame(walk);
        const points = route(name);

        if (calm.matches) {
            stand(...rooms[name].stand, 0);
            inside = name;
            return;
        }

        const length = points.reduce((sum, point, i) => {
            const from = i ? points[i - 1] : place;
            return sum + Math.hypot(point[0] - from[0], point[1] - from[1]);
        }, 0);
        // Longer walks go a little faster, so nobody waits more than ~2.2s
        const speed = Math.max(420, length / 2.2);
        let last = performance.now();
        let sincePrint = 0;
        let side = 1;

        const step = now => {
            let move = Math.min(0.05, (now - last) / 1000) * speed;
            last = now;

            while (points.length && move > 0) {
                const [x, y] = place;
                const [tx, ty] = points[0];
                const gap = Math.hypot(tx - x, ty - y);

                if (gap < 0.01) {
                    points.shift();
                    continue;
                }

                const part = Math.min(move, gap);
                const angle = Math.atan2(ty - y, tx - x) * 180 / Math.PI + 90;
                stand(x + (tx - x) / gap * part, y + (ty - y) / gap * part, angle);
                move -= part;
                sincePrint += part;

                if (sincePrint > 24) {
                    sincePrint = 0;
                    side = -side;
                    footprint(...place, angle, side);
                }
                if (part === gap) points.shift();
            }

            inside = roomAt(...place);
            if (points.length) walk = requestAnimationFrame(step);
            else inside = name;
        };
        walk = requestAnimationFrame(step);
    };

    const visit = (name, walking = true) => {
        if (name === current) return;
        current = name;

        const match = element => element.dataset.room === name;
        shapes.forEach(shape => shape.classList.toggle('is-lit', match(shape)));
        buttons.forEach(button => button.setAttribute('aria-pressed', String(match(button))));
        texts.forEach(text => text.classList.toggle('is-active', match(text)));
        if (walking) walkTo(name);
    };

    buttons.forEach(button =>
        button.addEventListener('click', () => visit(button.dataset.room)));
    shapes.forEach(shape =>
        shape.addEventListener('click', () => visit(shape.dataset.room)));
    nextButton.addEventListener('click', () =>
        visit(order[(order.indexOf(current) + 1) % order.length]));

    // The visitor comes in through the front door when the plan scrolls into view
    visit('hall', false);
    const arrival = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        arrival.disconnect();
        if (current === 'hall') walkTo('hall');
    }, { threshold: 0.4 });
    arrival.observe(document.getElementById('plan'));
});
