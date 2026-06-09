const SECRET = "NERDOUT";

const rows = Array.from(document.querySelectorAll("#board .row"));
const message = document.getElementById("message");
const keyboardEl = document.getElementById('keyboard');

let currentRow = 0;
let currentCol = 0;
const maxRows = rows.length;
const maxCols = SECRET.length;
let acceptingInput = true;

const keyLayout = [
  'QWERTYUIOP'.split(''),
  'ASDFGHJKL'.split(''),
  ['Enter','Z','X','C','V','B','N','M','Back']
];

const keyState = {}; // letter -> 'green'|'yellow'|'gray'

function setMessage(text) { message.textContent = text; }

function createKeyboard() {
  keyboardEl.innerHTML = '';
  keyLayout.forEach(row => {
    const rowEl = document.createElement('div');
    rowEl.className = 'keyboard-row';
    row.forEach(k => {
      const btn = document.createElement('button');
      btn.className = 'key';
      if (k === 'Enter' || k === 'Back') btn.classList.add('wide');
      btn.dataset.key = k;
      btn.textContent = k === 'Back' ? '⌫' : k;
      btn.addEventListener('click', onKeyClick);
      rowEl.appendChild(btn);
    });
    keyboardEl.appendChild(rowEl);
  });
}

function onKeyClick(e) {
  const k = e.currentTarget.dataset.key;
  handleKey(k);
}

function handleKey(k) {
  if (!acceptingInput) return;
  const tiles = rows[currentRow].querySelectorAll('.tile');

  if (k === 'Enter') { submitGuess(); return; }
  if (k === 'Back') {
    if (currentCol > 0) {
      const idx = currentCol - 1;
      const tile = tiles[idx];
      // stop any running pop animation immediately so backspace only fades
      tile.style.animation = 'none';
      // force a reflow to ensure the animation is cleared
      void tile.offsetWidth;
      tile.classList.remove('pop');
      // quick fade animation then clear
      tile.classList.add('fade');
      setTimeout(() => {
        tile.textContent = '';
        tile.classList.remove('filled', 'fade');
        // restore animation state
        tile.style.animation = '';
        currentCol = idx;
      }, 140);
    }
    return;
  }

  // letter key (only A-Z)
  if (typeof k === 'string' && k.length === 1 && /[a-zA-Z]/.test(k)) {
    if (currentCol < maxCols) {
      const tile = tiles[currentCol];
      tile.textContent = k.toUpperCase();
      tile.classList.add('filled', 'pop');
      // remove pop class after animation (matches CSS 140ms)
      setTimeout(() => tile.classList.remove('pop'), 160);
      currentCol++;
    }
  }
}

// physical keyboard support: map keys to the same behavior
window.addEventListener('keydown', (e) => {
  if (!acceptingInput) return;
  if (e.key === 'Enter') { e.preventDefault(); handleKey('Enter'); return; }
  if (e.key === 'Backspace') { e.preventDefault(); handleKey('Back'); return; }
  // letters
  if (/^[a-zA-Z]$/.test(e.key)) {
    e.preventDefault();
    handleKey(e.key);
  }
});

function updateKeyColor(letter, result) {
  letter = letter.toUpperCase();
  if (!letter || letter.length !== 1) return;
  const prev = keyState[letter];
  const newColor = result === 'correct' ? 'green' : result === 'present' ? 'yellow' : 'gray';
  // precedence: green > yellow > gray
  if (prev === 'green') return;
  if (prev === 'yellow' && newColor === 'gray') return;
  keyState[letter] = newColor;
  // update DOM
  const buttons = keyboardEl.querySelectorAll(`.key`);
  buttons.forEach(b => {
    if (b.dataset.key && b.dataset.key.toUpperCase() === letter) {
      b.classList.remove('green','yellow','gray');
      b.classList.add(newColor);
    }
  });
}

// banner element for win/lose messages
const banner = document.getElementById('banner');
function showBanner(text) {
  if (!banner) return;
  banner.textContent = text;
  banner.classList.remove('hidden');
  banner.classList.add('show');
  banner.setAttribute('aria-hidden','false');
  // hide after a moment
  setTimeout(() => {
    banner.classList.remove('show');
    banner.classList.add('hidden');
    banner.setAttribute('aria-hidden','true');
  }, 2200);
}

function scoreGuess(guess) {
  guess = guess.toUpperCase();
  const tiles = rows[currentRow].querySelectorAll('.tile');
  // disable input while reveal animation runs
  disableInput();

  const result = new Array(maxCols).fill('absent');
  const secretArr = SECRET.split('');

  for (let i = 0; i < maxCols; i++) {
    if (guess[i] === SECRET[i]) { result[i] = 'correct'; secretArr[i] = null; }
  }
  for (let i = 0; i < maxCols; i++) {
    if (result[i] === 'correct') continue;
    const idx = secretArr.indexOf(guess[i]);
    if (idx !== -1) { result[i] = 'present'; secretArr[idx] = null; }
  }

  const flipDuration = 520; // must match CSS .tile.reveal animation duration
  const tileDelay = 300; // delay between tiles

  // reveal tiles one-by-one
  for (let i = 0; i < maxCols; i++) {
    const cls = result[i] === 'correct' ? 'green' : result[i] === 'present' ? 'yellow' : 'gray';
    ((idx, clsName) => {
      setTimeout(() => {
        tiles[idx].classList.add('reveal');
        // set letter and apply color at mid-flip so it shows when tile flips over
        setTimeout(() => {
          tiles[idx].textContent = guess[idx] || '';
          tiles[idx].classList.add(clsName);
          updateKeyColor(guess[idx], result[idx]);
          // remove reveal class after animation completes
          setTimeout(() => tiles[idx].classList.remove('reveal'), flipDuration / 2);
        }, flipDuration / 2);
      }, idx * tileDelay);
    })(i, cls);
  }

  // after all reveals finished, advance game state
  const totalTime = tileDelay * maxCols + flipDuration;
  setTimeout(() => {
    if (guess === SECRET) {
      // banner on win
      showBanner('NERDOUT!');
      // domino dance: animate green tiles in the winning row
      const tilesRow = rows[currentRow].querySelectorAll('.tile');
      const dominoDelay = 100; // ms between tiles
      tilesRow.forEach((tile, i) => {
        if (tile.classList.contains('green')) {
          setTimeout(() => {
            tile.classList.add('domino');
            // remove domino class after animation ends
            setTimeout(() => tile.classList.remove('domino'), 560);
          }, i * dominoDelay);
        }
      });
      // leave input disabled on win
      return;
    }

    currentRow++;
    currentCol = 0;
    if (currentRow >= maxRows) {
      showBanner('L bozo');
      // leave input disabled
    } else {
      setMessage(`Guess ${currentRow + 1} of ${maxRows}`);
      enableInput();
    }
  }, totalTime);
}

function disableInput() {
  acceptingInput = false;
  // disable keyboard keys
  keyboardEl.querySelectorAll('.key').forEach(b => b.disabled = true);
}

function enableInput() {
  acceptingInput = true;
  keyboardEl.querySelectorAll('.key').forEach(b => b.disabled = false);
}

function submitGuess() {
  if (!acceptingInput) return;
  const tiles = rows[currentRow].querySelectorAll('.tile');
  const letters = Array.from(tiles).map(t => (t.textContent || '').trim());
  if (letters.some(l => l === '')) { alert(`Must be ${maxCols} letters`); return; }
  const guess = letters.join('').toUpperCase();
  scoreGuess(guess);
}

// no Guess / Restart buttons — submission via Enter key or on-screen Enter

// initialize
createKeyboard();
currentCol = 0;
enableInput();

// Splash and modal behavior
const playBtn = document.getElementById('playBtn');
const splash = document.getElementById('splash');
const howModal = document.getElementById('howModal');
const closeHow = document.getElementById('closeHow');

playBtn.addEventListener('click', () => {
  // fade out splash then show how-to modal
  splash.style.transition = 'opacity 360ms ease';
  splash.style.opacity = '0';
  setTimeout(() => { splash.style.display = 'none'; howModal.classList.remove('hidden'); howModal.setAttribute('aria-hidden','false'); }, 380);
});

closeHow.addEventListener('click', () => {
  howModal.classList.add('hidden');
  howModal.setAttribute('aria-hidden','true');
});