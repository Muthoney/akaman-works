// Opens portfolio images full size, with previous/next navigation.
document.addEventListener('DOMContentLoaded', () => {
    const viewer = document.getElementById('viewer');
    const shots = [...document.querySelectorAll('.shot')];

    if (!viewer || !shots.length) return;

    const image = viewer.querySelector('img');
    const caption = viewer.querySelector('.viewer-caption');
    let current = 0;

    const show = index => {
        current = (index + shots.length) % shots.length;
        const source = shots[current].querySelector('img');
        image.src = source.src;
        image.alt = source.alt;
        caption.textContent = source.alt;
    };

    shots.forEach((shot, index) => {
        shot.addEventListener('click', () => {
            show(index);
            viewer.showModal();
        });
    });

    viewer.querySelector('.viewer-close')
        .addEventListener('click', () => viewer.close());
    viewer.querySelector('.viewer-prev')
        .addEventListener('click', () => show(current - 1));
    viewer.querySelector('.viewer-next')
        .addEventListener('click', () => show(current + 1));

    // Clicking the dark area around the image closes the viewer.
    viewer.addEventListener('click', event => {
        if (event.target === viewer) viewer.close();
    });

    viewer.addEventListener('keydown', event => {
        if (event.key === 'ArrowLeft') show(current - 1);
        if (event.key === 'ArrowRight') show(current + 1);
    });
});
