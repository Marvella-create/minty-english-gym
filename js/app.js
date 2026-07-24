document.addEventListener('DOMContentLoaded', async () => {
  console.log('Minty English Gym loaded');

  try {
    const response = await fetch('data/phrase-bank.json');
    if (!response.ok) throw new Error('Unable to load phrase bank');

    const phrases = await response.json();
    console.log('Phrase Bank:', phrases);

    const list = document.getElementById('phrase-list');
    if (list && Array.isArray(phrases)) {
      list.innerHTML = '';
      phrases.forEach(item => {
        const li = document.createElement('li');
        li.textContent = item.phrase || item;
        list.appendChild(li);
      });
    }
  } catch (err) {
    console.error(err);
  }
});