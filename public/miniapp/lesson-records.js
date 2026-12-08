(() => {
  const records = document.getElementById('lesson-records');
  const month = document.getElementById('lesson-records-month');
  const course = document.getElementById('lesson-records-course');
  const scroll = document.getElementById('lesson-records-scroll');
  const empty = document.getElementById('lesson-records-empty');
  const total = document.getElementById('lesson-records-total');
  const count = document.getElementById('lesson-records-count');
  const countLabel = document.getElementById('lesson-records-count-label');
  const filters = Array.from(records.querySelectorAll('[data-record-status]'));
  const groups = Array.from(records.querySelectorAll('[data-record-group]'));
  const parentLabels = { all: '全部课程', upcoming: '待上课', review: '待评价', completed: '已完成' };
  const teacherLabels = { ...parentLabels, all: '累计授课', review: '待反馈' };
  // The attachment headers show 2 even though each selected state depicts 3 cards.
  const teacherCounts = { all: 9, upcoming: 2, review: 2, completed: 2 };
  const sampleMonth = '2026-08';
  const [year] = sampleMonth.split('-');
  let status = 'all';

  for (let number = 1; number <= 12; number++) {
    const value = `${year}-${String(number).padStart(2, '0')}`;
    month.add(new Option(value, value, value === sampleMonth, value === sampleMonth));
  }

  function render() {
    const role = records.dataset.recordRole || 'parent';
    const isTeacher = role === 'teacher';
    const labels = isTeacher ? teacherLabels : parentLabels;
    for (const filter of filters) {
      const filterStatus = filter.dataset.recordStatus;
      filter.textContent = labels[filterStatus];
      filter.setAttribute('aria-pressed', String(filterStatus === status));
    }

    let hasRecords = false;
    for (const group of groups) {
      const matchesStatus = status === 'all' || status === group.dataset.recordGroup;
      const matchesCourse = isTeacher || course.value === 'all' || course.value === group.dataset.course;
      group.hidden = group.dataset.recordRole !== role || month.value !== sampleMonth || !matchesStatus || !matchesCourse;
      hasRecords ||= !group.hidden;
    }
    course.closest('label').hidden = isTeacher;
    total.hidden = !isTeacher;
    count.textContent = hasRecords ? teacherCounts[status] : 0;
    countLabel.textContent = teacherLabels[status];
    empty.textContent = isTeacher ? '暂无授课记录' : '暂无上课记录';
    empty.hidden = hasRecords;
    scroll.scrollTop = 0;
  }

  for (const filter of filters) {
    filter.addEventListener('click', () => {
      status = filter.dataset.recordStatus;
      render();
    });
  }
  month.addEventListener('change', render);
  course.addEventListener('change', render);
  records.addEventListener('lesson-records-open', () => {
    status = 'all';
    month.value = sampleMonth;
    course.value = 'all';
    render();
  });
  render();
})();
