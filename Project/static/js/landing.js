// ============================================================
// landing.js — subtle entrance motion for the 3 door cards
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
    const doors = document.querySelectorAll('.door-card');
    doors.forEach((door, i) => {
        door.style.opacity = '0';
        door.style.transform = 'translateY(16px)';
        setTimeout(() => {
            door.style.transition = 'opacity 0.5s ease, transform 0.5s ease';
            door.style.opacity = '1';
            door.style.transform = 'translateY(0)';
        }, 120 * i);
    });
});
