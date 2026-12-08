// The learning center uses the dates marked in the reference as demo lessons.
const studyCourses = [13, 14, 15].map(day => ({
  date: `2026-08-${day}`,
  subject: '高一·数学',
  time: '14:00',
  teacher: '王涵老师',
  minutes: 60,
}));

document.querySelectorAll('.study-calendar').forEach(calendar => {
  const monthLabel = calendar.querySelector('.study-calendar-header time');
  const toggle = calendar.querySelector('.study-calendar-toggle');
  const days = calendar.querySelector('tbody');
  const [year, month] = monthLabel.dateTime.split('-').map(Number);
  const courseList = document.getElementById(calendar.dataset.courseList);
  const courseTemplate = document.getElementById('study-calendar-course-card');
  const courseDates = new Set(studyCourses.map(course => course.date));
  const teachingCourseDays = new Set([13, 14, 15]);
  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const weeksInMonth = Math.ceil((firstWeekday + daysInMonth) / 7);
  let selectedDay = 13;

  function dateFor(day) {
    return `${monthLabel.dateTime}-${String(day).padStart(2, '0')}`;
  }

  function renderCourses() {
    const date = dateFor(selectedDay);
    const matches = studyCourses.filter(course => course.date === date);
    if (!matches.length) {
      const empty = document.createElement('p');
      empty.className = 'study-calendar-empty';
      empty.textContent = '暂无课程';
      courseList.replaceChildren(empty);
      return;
    }

    const cards = matches.map(course => {
      const card = courseTemplate.content.cloneNode(true);
      const time = card.querySelector('time');
      card.querySelector('h3').textContent = course.subject;
      time.textContent = course.time;
      time.dateTime = `${course.date}T${course.time}`;
      card.querySelector('.study-calendar-course-schedule span').textContent =
        `${course.teacher} ｜ ${month}月${selectedDay}日 ｜ ${course.minutes}分钟`;
      return card;
    });
    courseList.replaceChildren(...cards);
  }

  function render(expanded) {
    const selectedWeek = Math.floor((firstWeekday + selectedDay - 1) / 7);
    const firstWeek = expanded ? 0 : selectedWeek;
    const endWeek = expanded ? weeksInMonth : selectedWeek + 1;
    const rows = document.createDocumentFragment();
    for (let week = firstWeek; week < endWeek; week++) {
      const row = rows.appendChild(document.createElement('tr'));
      for (let column = 0; column < 7; column++) {
        const day = week * 7 + column - firstWeekday + 1;
        const cell = row.insertCell();
        if (day < 1 || day > daysInMonth) continue;

        const dateTime = dateFor(day);
        const hasCourse = courseList ? courseDates.has(dateTime) : teachingCourseDays.has(day);
        const date = cell.appendChild(document.createElement(courseList ? 'button' : 'time'));
        date.textContent = day;
        if (courseList) {
          date.type = 'button';
          date.className = 'study-calendar-day';
          date.setAttribute('aria-label', `${year}年${month}月${day}日${hasCourse ? '，有课程' : ''}`);
          date.setAttribute('aria-pressed', String(day === selectedDay));
          date.setAttribute('aria-controls', courseList.id);
          date.addEventListener('click', () => {
            if (day === selectedDay) return;
            days.querySelector('[aria-pressed="true"]').setAttribute('aria-pressed', 'false');
            selectedDay = day;
            date.setAttribute('aria-pressed', 'true');
            renderCourses();
          });
        } else {
          date.dateTime = dateTime;
          date.classList.toggle('is-selected', day === selectedDay);
        }
        if (hasCourse) {
          cell.classList.add('has-course');
          if (!courseList) {
            const label = cell.appendChild(document.createElement('span'));
            label.className = 'sr-only';
            label.textContent = '有课程';
          }
        }
      }
    }

    days.replaceChildren(rows);
    toggle.setAttribute('aria-expanded', String(expanded));
    toggle.textContent = expanded ? '收起' : '展开';
  }

  toggle.addEventListener('click', () => render(toggle.getAttribute('aria-expanded') === 'false'));
  render(false);
  if (courseList) renderCourses();
});
