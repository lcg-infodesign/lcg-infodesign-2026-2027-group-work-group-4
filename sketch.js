//--- 1. set up di variabili universali

let csvPath = 'assets/wid_panel_2000_2024.csv';

// colore del grafico: uno per metrica (linea e pallino pieno); il cerchio in alto ne è la versione chiara
let metricColors = {
  times: '#354690', // multiplier
  usd: '#E05263'    // average income
};

// i 6 continenti: nome nel csv e nome sotto il grafico (\n = vai a capo); i paesi sono raggruppati per continente
let continents = [
  { key: 'Africa',        label: 'AFRICA' },
  { key: 'Asia',          label: 'ASIA' },
  { key: 'Europe',        label: 'EUROPE' },
  { key: 'North America', label: 'NORTH\nAMERICA' },
  { key: 'South America', label: 'SOUTH\nAMERICA' },
  { key: 'Oceania',       label: 'OCEANIA' }
];

let marginLeft = 74;   
let marginRight = 40;  
let marginTop = 16;    
let marginBottom = 74; 
let topSpace = 140;    // spazio sopra la linea del 3M: ci stanno le etichette delle barre tagliate (es. "6M")

// DUE METRICHE, cambiabili con il bottone in alto (metric = 'usd' oppure 'times'); la pagina parte con 'times'
//  usd   = reddito medio post-tax in dollari (la linea è l'income gap)
//  times = moltiplicatore: il 50% più povero vale sempre 1x, l'1% più ricco è "quante volte" guadagna di più
// le linee oltre il massimo vengono tagliate e continuano tratteggiate, con il valore scritto sopra
let metric = 'times';

let metricAxes = {
  usd: {
    min: 0,
    split: 1000000, // dove l'asse cambia scala
    max: 3000000,  // massimo dell'asse
    lowerShare: 0.76, // quanta altezza occupa il primo tratto (0 -> 1M)
    fineStart: 1200000, fineStep: 200000, fineSkip: 2000000, // linee sottili tra 1M e 3M (il 2M ha già la sua)
    ticks: [ // numeri scritti sull'asse (v = valore, label = testo)
      { v: 0,       label: '0' },
      { v: 200000,  label: '200K' },
      { v: 400000,  label: '400K' },
      { v: 600000,  label: '600K' },
      { v: 800000,  label: '800K' },
      { v: 1000000, label: '1M' },
      { v: 2000000, label: '2M' },
      { v: 3000000, label: '3M' }
    ],
    legend: ['BOTTOM 50%', 'TOP 1%', 'INCOME GAP']
  },
  times: {
    min: 1,
    split: 100,
    max: 200,
    lowerShare: 0.76,
    fineStart: 125, fineStep: 50, fineSkip: 150, // linee sottili a 125x e 175x, a metà tra 100x, 150x e 200x (il 150x ha già la sua)
    ticks: [
      { v: 1,   label: '1x' },
      { v: 20,  label: '20x' },
      { v: 40,  label: '40x' },
      { v: 60,  label: '60x' },
      { v: 80,  label: '80x' },
      { v: 100, label: '100x' },
      { v: 150, label: '150x' },
      { v: 200, label: '200x' }
    ],
    legend: ['BOTTOM 50% (1x)', 'TOP 1%', 'MULTIPLIER']
  }
};
// spiegazione scritta accanto ai bottoni: cambia con la metrica scelta
let metricDescriptions = {
  times: 'How many times more the top 1% earns than the bottom 50% (always 1x).',
  usd: 'Average post-tax income of the top 1% and the bottom 50%, in USD.'
};
let currentAxis = metricAxes.times; // l'asse della metrica scelta (deve essere quello di metric)

// dati
let years = [];  // tutti gli anni del csv, in ordine
let countries = [];  // tutti i paesi (ogni paese è una scatola: vedi readData)
let yearIndex = 0; // posizione dell'anno scelto dentro "years"

// valori animati, uno per paese
// ogni valore è una "share" (0 = base dell'asse, 1 = cima): così cambiando metrica i pallini scivolano--
// --da una scala all'altra senza salti, anche se i numeri (dollari / moltiplicatori) sono molto diversi
let poorBall = [];    // 50% più povero (estremo basso)
let richBall = [];  // 1% più ricco (estremo alto)

// posizioni x
let lineX = [] // x della linea di ogni paese
let labelX = []; // x del nome di ogni continente
let space = 6; // larghezza dello spazio di un paese

// interazione
let hoverCountry = -1; // paese sotto il mouse (-1 = nessuno)
let searchText = '';  // testo scritto nella ricerca (in minuscolo)

// pezzi della pagina html (ora sono p5.Element, trovati con select())
// se serve l'elemento html "vero" si usa .elt (es. searchInput.elt)
let tooltip, searchBox, searchInput, searchButton, yearBar, scrollBox, usdButton, timesButton;
let modeDesc, exploreButton;
let searchError; // avviso sotto la ricerca quando nessun paese contiene il testo scritto // spiegazione accanto ai bottoni della metrica, e il bottone EXPLORE

// --- 2. SETUP E LETTURA DEI DATI ---
// "async" + "await": setup aspetta che il csv sia caricato
async function setup() {
  noCanvas(); // il canvas lo creiamo quando i dati sono pronti

  // prende gli elementi html che ci servono
  // select('#nome') al posto di document.getElementById('nome'): restituisce null se l'elemento non c'è
  tooltip = select('#tooltip');
  searchBox = select('#searchBox');
  searchInput = select('#searchInput');
  searchButton = select('#searchButton');
  yearBar = select('#yearBar');
  scrollBox = select('#scrollBox');
  usdButton = select('#usdButton');
  timesButton = select('#timesButton');
  modeDesc = select('#modeDesc');
  try { // metrica scelta in precedenza (anche nella pagina del paese): se manca si parte da 'times'
    let saved = sessionStorage.getItem('metric');
    if (saved == 'usd' || saved == 'times') metric = saved;
  } catch (e) {}
  exploreButton = select('.explore-button');

  // .mouseClicked(funzione) al posto degli onclick scritti in index.html (scatta al click, come l'onclick di prima)
  exploreButton.mouseClicked(enterSite);

  let lines = await loadStrings(csvPath);
  readData(lines);

  // scrollBox.width e scrollBox.height sono le misure p5 della scatola (come clientWidth/clientHeight, perché #scrollBox non ha bordi)
  createCanvas(scrollBox.width, scrollBox.height).parent('chartBox');
  placeLines();
  drawYearBar();
  applyMode();

  // i due bottoni in alto a sinistra: scelgono la metrica del grafico
  // .mousePressed(funzione) al posto di .onclick = funzione (scatta quando premi, non quando rilasci)
  if (usdButton) usdButton.mousePressed(function () { setMetric('usd'); });
  if (timesButton) timesButton.mousePressed(function () { setMetric('times'); });

  // bottone lente: apre la casella (e ci mette subito il cursore: si scrive senza cliccarla); con del testo scritto la lente cerca, con la casella vuota la chiude
  setupSearchMenu();
  searchButton.mousePressed(function (event) {
    event.preventDefault(); // senza questo il browser dà il focus al bottone e ti toglie quello della casella appena aperta
    if (searchBox.hasClass('open') == false) {
      searchBox.addClass('open');
      searchInput.elt.focus(); // p5 non ha focus(): serve l'elemento html vero
    } else if (searchInput.value().trim() != '') {
      submitSearch();
    } else {
      closeSearch();
    }
  });

  // ogni volta che scrivi nella ricerca: salviamo il testo (evidenzia i paesi nel grafico) e aggiorniamo la finestra dei suggerimenti
  searchInput.input(function () { 
    searchText = searchInput.value().trim().toLowerCase(); // trim() di p5 non esiste in p5 v2, e toLowerCase non ha equivalenti
    updateSearchMenu();
  });
}

// i paesi tra cui cercare
function searchList() {
  return countries;
}

// apre il profilo del paese c nell'anno scelto
function goToCountry(c) {
  location.href = 'country.html?c=' + c.iso + '&y=' + years[yearIndex];
}

// FINESTRA DEI SUGGERIMENTI (al posto del menu del browser): la crea setupSearchMenu, sta sotto la casella, stile in .search-menu (style.css)
let searchMenu;          // la finestra
let searchMatches = [];  // i paesi che corrispondono al testo scritto, nell'ordine della finestra
let searchActive = -1;   // voce scelta con le frecce su/giu' (-1 = nessuna)

// crea finestra e avviso, e collega tastiera e click (chiamata una volta, quando la lista dei paesi e' pronta)
function setupSearchMenu() {
  // avviso "non e' un paese": nasce nascosto sotto la casella, si mostra con la classe 'visible' (vedi .search-error in style.css)
  searchError = createDiv('Guten morgen! das ist nicht ein country schatz!').addClass('search-error').parent(searchBox);
  searchMenu = createDiv('').addClass('search-menu').parent(searchBox);

  // click su una voce: apre quel paese (mousedown + preventDefault: la casella non perde il focus prima del click)
  searchMenu.elt.addEventListener('mousedown', function (e) {
    let item = e.target.closest('.search-item');
    if (item == null) return;
    e.preventDefault();
    goToCountry(searchMatches[Number(item.dataset.i)]);
  });
  // mouse sopra una voce: diventa quella scelta (cosi' mouse e frecce non ne evidenziano due insieme)
  searchMenu.elt.addEventListener('mousemove', function (e) {
    let item = e.target.closest('.search-item');
    if (item != null) setSearchActive(Number(item.dataset.i), false);
  });

  // tastiera dentro la casella (la ascolta la casella stessa, non dipende dalla versione di p5)
  searchInput.elt.addEventListener('keydown', function (e) {
    if (e.key == 'ArrowDown') { e.preventDefault(); moveSearchActive(1); }
    if (e.key == 'ArrowUp')   { e.preventDefault(); moveSearchActive(-1); }
    if (e.key == 'Enter')     { e.preventDefault(); submitSearch(); }
    if (e.key == 'Escape')    { e.preventDefault(); closeSearch(); }
  });
}

// paesi il cui nome contiene il testo: prima quelli che iniziano cosi', poi gli altri, in ordine alfabetico
function findMatches(text) {
  let starts = [];
  let inside = [];
  for (let c of searchList()) {
    let name = c.name.toLowerCase();
    if (name.startsWith(text)) starts.push(c);
    else if (name.includes(text)) inside.push(c);
  }
  let byName = function (a, b) { return a.name.localeCompare(b.name); };
  return starts.sort(byName).concat(inside.sort(byName));
}

// aggiorna finestra e avviso con il testo scritto (chiamata a ogni tasto)
function updateSearchMenu() {
  let text = searchInput.value().trim().toLowerCase(); // trim() di p5 non esiste in p5 v2, e toLowerCase non ha equivalenti
  searchActive = -1;
  searchMatches = (text == '') ? [] : findMatches(text);

  let wrong = (text != '' && searchMatches.length == 0);
  if (wrong) { searchInput.addClass('no-match'); searchError.addClass('visible'); }
  else { searchInput.removeClass('no-match'); searchError.removeClass('visible'); }

  if (searchMatches.length == 0) {
    searchMenu.removeClass('visible');
    return;
  }

  // una voce per paese, con la parte scritta in grassetto
  let html = '';
  for (let i = 0; i < searchMatches.length; i++) {
    let name = searchMatches[i].name;
    let at = name.toLowerCase().indexOf(text);
    html += '<div class="search-item" data-i="' + i + '">' + name.slice(0, at) + '<b>' + name.slice(at, at + text.length) + '</b>' + name.slice(at + text.length) + '</div>';
  }
  searchMenu.html(html);
  searchMenu.elt.scrollTop = 0;
  searchMenu.addClass('visible');
}

// evidenzia la voce i (e, se serve, scorre la finestra per farla vedere)
function setSearchActive(i, scroll) {
  searchActive = i;
  let items = searchMenu.elt.querySelectorAll('.search-item');
  for (let k = 0; k < items.length; k++) items[k].classList.toggle('active', k == i);
  if (scroll && items[i]) items[i].scrollIntoView({ block: 'nearest' });
}

// frecce su/giu': passa alla voce dopo o prima (dall'ultima si torna alla prima)
function moveSearchActive(step) {
  let n = searchMatches.length;
  if (n == 0) return;
  let next = (searchActive < 0) ? (step > 0 ? 0 : n - 1) : (searchActive + step + n) % n;
  setSearchActive(next, true);
}

// Invio o lente con del testo: apre la voce scelta, altrimenti il primo paese della lista; se non c'e' nessun paese, l'avviso
function submitSearch() {
  updateSearchMenuIfStale();
  if (searchMatches.length == 0) {
    if (searchInput.value().trim() != '') { searchInput.addClass('no-match'); searchError.addClass('visible'); }
    return;
  }
  goToCountry(searchMatches[searchActive >= 0 ? searchActive : 0]);
}

// la lista dei suggerimenti va ricalcolata solo se e' vuota ma c'e' del testo (per esempio subito dopo aver aperto la casella)
function updateSearchMenuIfStale() {
  if (searchMatches.length == 0 && searchInput.value().trim() != '') {
    let keep = searchActive;
    updateSearchMenu();
    searchActive = keep;
  }
}

// chiude la ricerca: svuota la casella, toglie l'evidenziazione dei paesi e la casella torna chiusa
function closeSearch() {
  searchInput.value('');
  searchText = '';
  searchInput.removeClass('no-match');
  searchError.removeClass('visible');
  searchMenu.removeClass('visible');
  searchMatches = [];
  searchBox.removeClass('open');
}

// quando la finestra cambia dimensione, il grafico si adatta
function windowResized() {
  if (countries.length == 0) return;
  scrollBox = select('#scrollBox'); // width e height di p5 sono la misura del momento della select(): si riseleziona per averle aggiornate
  resizeCanvas(scrollBox.width, scrollBox.height);
  lineX = [];
  labelX = [];
  placeLines();
}

// il csv usa la virgola per i decimali (0,1886): la trasformiamo in punto e poi in numero
// str() e float() di p5 al posto di String() e parseFloat()
function toNumber(text) {
  return float(str(text).replace(',', '.'));
}

// da nome del continente ('Asia') a numero (1)
function continentNumber(name) {
  for (let i = 0; i < continents.length; i++) {
    if (continents[i].key == name) return i;
  }
}

// legge il csv e crea la lista "countries"
function readData(lines) {
  let header = lines[0].split(';'); // nomi delle colonne (split() di p5 non esiste in p5 v2: si usa .split di javascript)
  let byCode = {};   // scheda di ogni paese, trovata con il suo codice (per esempio "IT")

  for (let n = 1; n < lines.length; n++) { // si parte da 1: la riga 0 è l'intestazione
    if (lines[n] == '') continue;

    // la Santa Sede (Holy See / Vaticano) non ha dati e lasciava un buco tra Grecia e Ungheria: la saltiamo
    let lower = lines[n].toLowerCase();
    if (lower.includes('holy see') || lower.includes('vatican')) continue;

    // mette i valori della riga in una scatola con i nomi delle colonne
    // così possiamo scrivere row.year invece di contare le colonne
    let fields = lines[n].split(';');
    let row = {};
    for (let c = 0; c < header.length; c++) {
      row[header[c]] = fields[c];
    }

    // aggiunge l'anno alla lista solo se non c'è già
    let year = float(row.year);
    if (years.includes(year) == false) years.push(year);

    // la prima volta che vediamo un paese, creiamo la sua scheda
    if (byCode[row.iso2] == undefined) {
      byCode[row.iso2] = {
        iso: row.iso2,
        name: row.country_name,
        continent: continentNumber(row.continent),
        poor: {}, // reddito del 50% più povero, per ogni anno
        rich: {}  // reddito dell'1% più ricco, per ogni anno
      };
    }

    byCode[row.iso2].poor[year] = toNumber(row.avg_posttax_usd_bottom50);
    byCode[row.iso2].rich[year] = toNumber(row.avg_posttax_usd_top1);
  }

  // sort() e localeCompare() restano quelli di javascript: in p5 v2 sort() non esiste più
  years.sort(function (a, b) { return a - b; }); // dal più piccolo al più grande

  // mette le schede in una lista, ordinata prima per continente e poi per nome
  for (let code in byCode) countries.push(byCode[code]);
  countries.sort(function (a, b) {
    if (a.continent != b.continent) return a.continent - b.continent;
    return a.name.localeCompare(b.name);
  });

  yearIndex = years.length - 1; // si parte dall'ultimo anno
}

// calcola la x di ogni paese e il centro del nome di ogni continente
function placeLines() {
  let gap = 34;       // spazio tra un continente e il successivo
  let x = marginLeft; // da dove parte il disegno

  // spazio per un paese = (larghezza libera meno i buchi) diviso il numero di paesi
  let freeWidth = width - marginLeft - marginRight - gap * (continents.length - 1);
  space = freeWidth / countries.length;

  for (let i = 0; i < continents.length; i++) {
    let start = x;
    for (let c = 0; c < countries.length; c++) {
      if (countries[c].continent == i) { // il paese è di questo continente?
        lineX.push(x + space / 2);       // la linea sta al centro del suo spazio
        x = x + space;
      }
    }
    labelX.push((start + x) / 2); // il nome sta al centro del continente
    x = x + gap;
  }
}


// 3. FUNZIONI PER IL GRAFICO

// reddito del 50% più povero del paese i, nell'anno scelto
function getPoor(i) {
  return countries[i].poor[years[yearIndex]];
}

// reddito dell'1% più ricco del paese i, nell'anno scelto
function getRich(i) {
  return countries[i].rich[years[yearIndex]];
}

// la differenza tra i due (income gap, in dollari)
function getDiff(i) {
  return getRich(i) - getPoor(i);
}

// il moltiplicatore: quante volte l'1% più ricco guadagna più del 50% più povero
function getRatio(i) {
  return getRich(i) / getPoor(i);
}

// i due estremi nella metrica scelta: in dollari, oppure in "volte" (il 50% più povero è sempre 1x)
function poorValue(i) {
  if (metric == 'times') return 1;
  return getPoor(i);
}
function richValue(i) {
  if (metric == 'times') return getRatio(i);
  return getRich(i);
}

// true se il paese ha entrambi i valori maggiori di 0
function hasData(i) {
  return getPoor(i) > 0 && getRich(i) > 0;
}

// l'1% del paese i è oltre il massimo dell'asse? si guarda il valore arrotondato come viene scritto:
// 200, 4x diventa "200x", quindi resta un pallino sulla linea del 200x e non viene tagliato
// (in dollari il valore si scrive in milioni con un decimale: 3.020.000 diventa "3M")
function isCut(i) {
  let v = richValue(i);
  if (metric == 'times') return round(v) > currentAxis.max;
  return round(v / 100000) * 100000 > currentAxis.max;
}

// altezza delle linee tagliate: se due numeri scritti sopra si coprirebbero, quello più grande sta più in alto
// (0 = livello più basso). si guarda la larghezza vera del testo, quindi "10.7M" ha bisogno di più spazio di "6M"
let cutLevel = [];
let cutStep = 16;        // quanto sale ogni livello (pixel)
let cutPadding = 6;      // aria tra due numeri vicini (pixel)

function updateCutLevels() {
  cutLevel = [];

  // le linee tagliate, dal numero più piccolo al più grande
  let cut = [];
  for (let i = 0; i < countries.length; i++) {
    if (hasData(i) && isCut(i)) cut.push(i);
  }
  cut.sort(function (a, b) { return richValue(a) - richValue(b); });

  // quanti livelli ci stanno: dalla linea del massimo (meno 30px di trattino) fino sotto la legenda (che finisce a circa 40px dall'alto)
  // se servono più livelli di questi i numeri più alti si sovrappongono: in quel caso aumenta topSpace
  let cutMaxLevel = floor(((marginTop + topSpace) - 30 - 40 - 15) / cutStep);

  push(); // stesso carattere e grandezza che usa drawCutLabel, per misurare bene
  textFont('Geist Mono');
  textSize(15);

  // ogni numero sale sopra a tutti i numeri più piccoli che toccherebbe (stessa zona in orizzontale)
  let placed = [];
  for (let k = 0; k < cut.length; k++) {
    let i = cut[k];
    let half = (textWidth(formatCut(richValue(i))) + cutPadding) / 2;
    let left = lineX[i] - half;
    let right = lineX[i] + half;

    let level = 0;
    for (let p = 0; p < placed.length; p++) {
      if (left < placed[p].right && right > placed[p].left) level = max(level, placed[p].level + 1);
    }
    placed.push({ left: left, right: right, level: level });
    cutLevel[i] = min(level, cutMaxLevel);
  }
  pop();
}

// il paese i è evidenziato? (mouse sopra, oppure il nome contiene il testo cercato)
function isHighlighted(i) {
  if (i == hoverCountry) return true;
  if (searchText == '') return false;
  return countries[i].name.toLowerCase().includes(searchText);
}

// da valore a share (0 = base dell'asse, 1 = cima), asse a due tratti
function shareOf(value) {
  let v = constrain(value, currentAxis.min, currentAxis.max); // oltre il massimo ci si ferma al massimo
  if (v <= currentAxis.split) {
    return ((v - currentAxis.min) / (currentAxis.split - currentAxis.min)) * currentAxis.lowerShare;
  }
  return currentAxis.lowerShare + ((v - currentAxis.split) / (currentAxis.max - currentAxis.split)) * (1 - currentAxis.lowerShare);
}

// da share a posizione y sul canvas
function yFromShare(share) {
  let base = height - marginBottom;     // y della base dell'asse
  let plotTop = marginTop + topSpace;   // y della cima dell'asse
  return base - share * (base - plotTop);
}

// da valore (nella metrica scelta) a posizione y
function yPosition(value) {
  return yFromShare(shareOf(value));
}

// numero con il punto delle migliaia: 1419388 diventa "1.419.388"
// nfc() di p5 mette le virgole (1,419,388), poi le cambiamo in punti
function formatFull(n) {
  return nfc(round(n)).replace(/,/g, '.');
}

// versione corta per le linee tagliate: 6000000 diventa "6M", 3600000 diventa "3.6M"
// nf(numero, cifre prima della virgola, cifre dopo) al posto di toFixed
function formatShort(v) {
  return nf(v / 1000000, 0, 1).replace('.0', '') + 'M';
}

// moltiplicatore scritto bene: 4.8 resta "4.8x", 46.09 diventa "46x"
function formatTimes(n) {
  if (n < 10) return nf(n, 0, 1) + 'x';
  return round(n) + 'x';
}

// valore di una linea tagliata, scritto nella metrica scelta
function formatCut(v) {
  if (metric == 'times') return formatTimes(v);
  return formatShort(v);
}

// cambia metrica (chiamata dai due bottoni)
function setMetric(name) {
  metric = name;
  try { sessionStorage.setItem('metric', name); } catch (e) {}   // la ricorda anche la pagina del paese (e il ritorno qui)
  applyMode();
}

// accende o spegne la classe 'active' di un bottone (addClass / removeClass al posto di classList.toggle)
function setActive(button, on) {
  if (button == null) return;
  if (on) button.addClass('active');
  else button.removeClass('active');
}

// applica la metrica scelta: asse e bottone attivo (quello scelto ha i colori invertiti)
function applyMode() {
  currentAxis = metricAxes[metric];
  setActive(usdButton, metric == 'usd');
  setActive(timesButton, metric == 'times');
  if (modeDesc) modeDesc.html(metricDescriptions[metric]);
  // classe sul <body> con la metrica scelta: l'avviso della ricerca prende il suo colore (vedi .search-error in style.css)
  select('body').removeClass('metric-usd');
  select('body').removeClass('metric-times');
  select('body').addClass('metric-' + metric);
}

// c'è una finestra aperta (intro o TEAM)?
// select() accetta qualsiasi selettore css, anche 'dialog[open]'
function dialogIsOpen() {
  return select('dialog[open]') != null || introIsOpen();
}

// l'intro (sfondo sfocato con EXPLORE) è ancora aperta?
// si chiude quando <html> prende la classe 'intro-seen' (la mette enterSite, o lo script nell'head di index.html)
function introIsOpen() {
  return select('html').hasClass('intro-seen') == false;
}

// bottone EXPLORE dell'intro (collegata al bottone con mouseClicked in setup): chiude l'intro (sfuma, vedi style.css)
// non si salva nulla: a ogni refresh l'intro riparte; quando torni dai paesi la salta lo script nell'head di index.html
function enterSite() {
  select('html').addClass('intro-seen');
}


// 4. MOUSE E TOOLTIP

// click su una linea: apre la pagina di dettaglio del paese, passando codice (c) e anno (y)
function mouseClicked() {
  if (hoverCountry < 0) return; // nessuna linea sotto il mouse
  location.href = 'country.html?c=' + countries[hoverCountry].iso + '&y=' + years[yearIndex]; // (location.href resta JS tradizionale, p5 non ha un comando per cambiare pagina)
}

// quale paese è sotto il mouse? (-1 = nessuno)
function findCountryUnderMouse() {
  if (dialogIsOpen()) return -1; // con una finestra aperta il grafico non risponde

  // mouse fuori dal grafico
  if (mouseX < 0 || mouseX > width || mouseY < 0 || mouseY > height) return -1;

  // trova la linea più vicina al mouse (guardando solo la x)
  let closest = 0;
  for (let j = 1; j < countries.length; j++) {
    if (abs(lineX[j] - mouseX) < abs(lineX[closest] - mouseX)) closest = j;
  }

  // se è troppo lontana, il mouse non è su nessuna linea
  if (abs(lineX[closest] - mouseX) > max(space / 2, 3.5)) return -1;
  if (hasData(closest) == false) return -1;

  // controlla anche l'altezza: dalla cima della linea (con un po' di margine) al pallino in basso
  let top = yFromShare(richBall[closest]) - 18;
  if (isCut(closest)) top -= cutLevel[closest] * cutStep; // le linee tagliate più alte arrivano più su
  let bottom = yFromShare(poorBall[closest]) + 8;
  if (mouseY >= top && mouseY <= bottom) return closest;

  return -1;
}

// mostra il riquadro con i dati del paese sotto il mouse
function updateTooltip() {
  if (hoverCountry < 0) {
    tooltip.removeClass('visible');
    return;
  }

  // testo del riquadro: nome del paese e i tre valori
  let html = '<div class="tt-name">' + countries[hoverCountry].name.toUpperCase() + '</div>';
  html += '<div class="tt-row">Top 1% avg income:<b>' + formatFull(getRich(hoverCountry)) + ' USD</b></div>';
  html += '<div class="tt-row">Bottom 50% avg income:<b>' + formatFull(getPoor(hoverCountry)) + ' USD</b></div>';
  if (metric == 'times') {
    html += '<div class="tt-row tt-gap">Top 1% earns<b>' + formatTimes(getRatio(hoverCountry)) + ' the Bottom 50%</b></div>';
  } else {
    html += '<div class="tt-row tt-gap">Income gap:<b>' + formatFull(getDiff(hoverCountry)) + ' USD</b></div>';
  }
  tooltip.html(html);           // .html(testo) al posto di .innerHTML = testo
  tooltip.addClass('visible'); // prima lo accendiamo, così possiamo misurarlo

  // posizione: a metà della linea, di fianco ad essa
  let i = hoverCountry;
  let rect = scrollBox.elt.getBoundingClientRect(); // il canvas non parte da 0,0 della pagina (p5 non ha un equivalente)
  let barX = rect.left + lineX[i];
  let midY = rect.top + (yFromShare(richBall[i]) + yFromShare(poorBall[i])) / 2;

  // size() senza numeri restituisce larghezza e altezza attuali dell'elemento
  let box = tooltip.size();
  let w = box.width;
  let h = box.height;

  // preferisce stare a destra della linea; se non ci sta va a sinistra
  let x = barX + 16;
  if (x + w > windowWidth - 10) x = max(10, barX - w - 16);
  let y = constrain(midY - h / 2, 10, windowHeight - h - 10);

  // position(x, y, 'fixed') al posto di style.left / style.top
  // 'fixed' serve perché x e y sono misurate sulla finestra (senza, p5 userebbe 'absolute')
  tooltip.position(x, y, 'fixed');
}

// draw ripete questo codice di continuo (circa 60 volte al secondo)
function draw() {
  if (countries.length == 0) return; // dati non ancora pronti

  background('#FFFCF2');
  moveBalls();
  updateCutLevels(); // a che altezza sta ogni linea tagliata (prima del mouse: l'area sensibile dipende da qui)
  hoverCountry = findCountryUnderMouse();
  updateTooltip();

  textFont('Geist Mono');

  drawGrid();
  drawLegend();

  // linea di base (l'inizio dell'asse): sottile e trasparente, sta dietro ai paesi
  stroke('#25241B80');
  strokeWeight(1);
  strokeCap(SQUARE);
  line(marginLeft - 4, yPosition(currentAxis.min), width - marginRight + 2, yPosition(currentAxis.min));

  // paesi: prima quelli normali, poi quelli evidenziati (così stanno sopra)
  for (let i = 0; i < countries.length; i++) {
    if (hasData(i) && isHighlighted(i) == false) drawCountry(i);
  }
  for (let i = 0; i < countries.length; i++) {
    if (hasData(i) && isHighlighted(i)) drawCountry(i);
  }

  // numeri delle linee tagliate, sopra a tutto
  for (let i = 0; i < countries.length; i++) {
    if (hasData(i) && isCut(i) && isHighlighted(i) == false) drawCutLabel(i);
  }
  for (let i = 0; i < countries.length; i++) {
    if (hasData(i) && isCut(i) && isHighlighted(i)) drawCutLabel(i);
  }

  drawContinentNames();
}

// animazione: ogni fotogramma i pallini fanno il 16% della strada verso la posizione vera
// (vale anche quando cambi metrica: i pallini scivolano da una scala all'altra)
function moveBalls() {
  for (let i = 0; i < countries.length; i++) {
    let poorTarget = undefined; // senza dati non c'è un bersaglio
    let richTarget = undefined;
    if (hasData(i)) {
      poorTarget = shareOf(poorValue(i));
      richTarget = shareOf(richValue(i));
    }
    poorBall[i] = slide(poorBall[i], poorTarget);
    richBall[i] = slide(richBall[i], richTarget);
  }
}

// avvicina "now" a "target"
function slide(now, target) {
  if (target == undefined) return now;  // nessun dato: resta dov'è
  if (now == undefined) return target;  // prima volta: salta subito alla posizione
  return lerp(now, target, 0.16);
}

// linee orizzontali, numeri sull'asse e titolo dell'asse
function drawGrid() {
  textSize(15);

  // linee sottili nel secondo tratto (1M -> 3M oppure 100x -> 200x)
  stroke('#DAD7C6');
  strokeWeight(1);
  for (let v = currentAxis.fineStart; v < currentAxis.max; v += currentAxis.fineStep) {
    if (v == currentAxis.fineSkip) continue; // ha già la sua linea scura
    line(marginLeft - 4, yPosition(v), width - marginRight, yPosition(v));
  }

  // linee principali con il loro numero
  for (let k = 0; k < currentAxis.ticks.length; k++) {
    let y = yPosition(currentAxis.ticks[k].v);

    if (currentAxis.ticks[k].v >= currentAxis.split) stroke('#25241B'); // secondo tratto: scure
    else stroke('#E3E0CF');                                // primo tratto: chiare
    strokeWeight(1);
    line(marginLeft - 4, y, width - marginRight, y);

    noStroke();
    fill('#25241B');
    textAlign(RIGHT, CENTER);
    textSize(17);        // numeri dell'asse: un po' piu' grandi (normale, non grassetto)
    text(currentAxis.ticks[k].label, marginLeft - 14, y);
    textSize(15);
  }
}

// disegna un paese: pallino pieno (50% più povero), cerchio vuoto (1% più ricco) e la linea in mezzo
function drawCountry(i) {
  let highlighted = isHighlighted(i);
  let somethingHighlighted = (hoverCountry >= 0 || searchText != '');
  let faded = somethingHighlighted && highlighted == false; // sfumato se è evidenziato un altro paese

  // colore: aggiungendo '40' alla fine di '#RRGGBB' diventa quasi trasparente
  let colorText = metricColors[metric];
  if (faded) colorText = colorText + '40';

  // spessore della linea e grandezza dei pallini (più grandi se evidenziato)
  let lineWeight = 2;
  if (highlighted) lineWeight = 3;
  let marker = constrain(space * 0.8, 3, 6);
  if (highlighted) marker += 3;

  let x = lineX[i];
  let poorY = yFromShare(poorBall[i]);
  let richY = yFromShare(richBall[i]);

  // la linea tra i due gruppi
  strokeCap(SQUARE);
  stroke(colorText);
  strokeWeight(lineWeight);
  line(x, poorY, x, richY);

  if (isCut(i) == false) {
    // estremo alto: cerchio vuoto, riempito con il colore chiaro della metrica
    // (il colore della metrica mescolato all'80% con lo sfondo)
    strokeWeight(1.5);
    let lightColor = lerpColor(color(metricColors[metric]), color('#FFFCF2'), 0.8);
    if (faded) fill(lerpColor(lightColor, color('#FFFCF2'), 0.75)); // sfumato ma non trasparente
    else fill(lightColor);
    circle(x, richY, marker + 1);
  } else {
    // l'1% è oltre il massimo: la linea continua tratteggiata (il valore lo scrive drawCutLabel, dopo tutti i paesi)
    // (p5 non ha un comando per il tratteggio: lo facciamo con tanti trattini, vedi dashedLine)
    strokeWeight(lineWeight);
    noFill();
    dashedLine(x, richY, richY - 26 - cutLevel[i] * cutStep);
  }

  // estremo basso: pallino pieno, disegnato per ultimo così sta sopra la linea
  noStroke();
  fill(colorText);
  circle(x, poorY, marker + 1);
}

// linea verticale tratteggiata da y1 (in basso) a y2 (in alto): trattini di 3px, poi 3px di vuoto
function dashedLine(x, y1, y2) {
  for (let y = y1; y > y2; y -= 6) {
    line(x, y, x, max(y - 3, y2)); // max: l'ultimo trattino non supera la fine della linea
  }
}

// valore di una linea tagliata, scritto sopra la sua linea tratteggiata
// si scrive dopo tutti i paesi, e con un contorno color sfondo, così una linea più alta lì accanto non passa sopra al numero
function drawCutLabel(i) {
  let faded = (hoverCountry >= 0 || searchText != '') && isHighlighted(i) == false;
  let x = lineX[i];
  let y = yFromShare(richBall[i]) - 30 - cutLevel[i] * cutStep;

  stroke('#FFFCF2');
  strokeWeight(4);
  strokeJoin(ROUND);
  if (faded) fill('#8B887340');
  else fill('#8B8873');
  textSize(15);
  textAlign(CENTER, BOTTOM);
  text(formatCut(richValue(i)), x, y);
  strokeJoin(MITER); // torna al valore di prima
}

// legenda in alto a destra: pallino = 50% più povero, cerchio vuoto = 1% più ricco, linea = income gap
function drawLegend() {
  push(); // push e pop: le modifiche qui dentro non escono dalla funzione
  textSize(18); // come il testo accanto ai bottoni
  textAlign(LEFT, CENTER);

  let y = marginTop + 14;
  let items = currentAxis.legend;
  let gapBetween = 22;

  // larghezza totale della legenda (icona + testo, per ogni voce), per allinearla a destra
  let total = 0;
  for (let k = 0; k < items.length; k++) total += 22 + textWidth(items[k]);
  total += gapBetween * (items.length - 1);

  let x = width - marginRight - total;
  for (let k = 0; k < items.length; k++) {
    let cx = x + 7; // centro dell'icona
    stroke('#25241B');
    strokeWeight(1.5);

    if (k == 0) { fill('#25241B'); noStroke(); circle(cx, y, 11); }
    if (k == 1) { fill('#FFFCF2'); circle(cx, y, 11); }
    if (k == 2) {
      line(cx, y - 10, cx, y + 10);
      line(cx - 4, y - 10, cx + 4, y - 10);
      line(cx - 4, y + 10, cx + 4, y + 10);
    }

    noStroke();
    fill('#25241B');
    text(items[k], x + 22, y);
    x += 22 + textWidth(items[k]) + gapBetween;
  }
  pop();
}

// nomi dei continenti sotto la linea di base
function drawContinentNames() {
  noStroke();
  fill('#25241B');
  textSize(16);
  textLeading(22); // distanza tra le due righe di un nome
  textAlign(CENTER, TOP);
  for (let g = 0; g < continents.length; g++) {
    text(continents[g].label, labelX[g], yPosition(currentAxis.min) + 22);
  }
}

// ---------------------------------------------------------------------------
// 6. BARRA DEGLI ANNI E TASTIERA
// ---------------------------------------------------------------------------

// gli elementi p5 che drawYearBar ha creato l'ultima volta (si tolgono prima di ridisegnare)
let yearItems = [];
let yearBarBusy = false; // true mentre la barra si sta ridisegnando

// mette l'elemento dentro "parentElement" e se lo ricorda, così al prossimo disegno si può togliere
function placeInYearBar(element, parentElement) {
  element.parent(parentElement); // .parent(elemento) al posto di appendChild
  yearItems.push(element);
  return element;
}

// disegna 7 posti: 3 anni prima, quello scelto al centro, 3 anni dopo
// createButton / createDiv / createSpan, .addClass e .mouseClicked al posto dell'html scritto a mano con gli onclick
// (.mouseClicked scatta al click, come l'onclick di prima: serve per il numero dell'anno, che apre una casella con il focus)
function drawYearBar() {
  // togliere la casella dell'anno può far scattare il suo onblur, che richiama questa funzione: la seconda chiamata si ferma qui
  if (yearBarBusy) return;
  yearBarBusy = true;

  for (let item of yearItems) item.remove(); // remove() toglie l'elemento dalla pagina e dalla memoria di p5
  yearItems = [];

  let arrowLeft = '<img src="illustration/arrow.svg" alt="">';
  let arrowRight = '<img src="illustration/arrow.svg" alt="">';

  for (let offset = -3; offset <= 3; offset++) {
    let pos = yearIndex + offset; // posizione dell'anno di questo posto

    if (pos < 0 || pos >= years.length) {
      // non esiste un anno qui: posto vuoto
      placeInYearBar(createSpan('').addClass('year-button empty'), yearBar);

    } else if (offset != 0) {
      // anno normale: un bottone
      let button = placeInYearBar(createButton(str(years[pos])).addClass('year-button'), yearBar);
      button.mouseClicked(function () { changeYear(pos); });

    } else {
      // anno scelto: numero grande con le due frecce (spente al primo e all'ultimo anno)
      let current = placeInYearBar(createDiv('').addClass('current-year'), yearBar);

      let left = placeInYearBar(createButton('').addClass('year-arrow').html(arrowLeft), current);
      if (pos == 0) left.attribute('disabled', ''); // attribute(nome, valore) al posto di setAttribute
      left.mouseClicked(function () { changeYear(pos - 1); });

      let number = placeInYearBar(createDiv(str(years[pos])).addClass('year-number'), current);
      number.attribute('title', 'Click to type a year');
      number.mouseClicked(editYear);

      let right = placeInYearBar(createButton('').addClass('year-arrow').html(arrowRight), current);
      if (pos == years.length - 1) right.attribute('disabled', '');
      right.mouseClicked(function () { changeYear(pos + 1); });
    }
  }

  yearBarBusy = false;
}

// cambia anno (chiamata dai bottoni e dalle frecce della tastiera)
// i pallini si muovono da soli: ci pensa moveBalls()
function changeYear(newIndex) {
  if (newIndex < 0 || newIndex >= years.length) return; // anno che non esiste: niente
  yearIndex = newIndex;
  drawYearBar();
}

// click sul numero dell'anno: diventa una casella dove scrivere un anno (Invio per andarci, Esc o click fuori per annullare)
// Invio ed Esc li ascolta la casella stessa (non dipendono dalla versione di p5), il click fuori lo gestisce mousePressed (qui sotto)
function editYear() {
  if (select('#yearInput') != null) return; // la casella è già aperta
  let number = select('.year-number');
  number.html(''); // toglie il numero

  // createInput() al posto dell'html scritto a mano: .id, .addClass e .attribute mettono le stesse cose di prima
  let box = placeInYearBar(createInput(''), number);
  box.id('yearInput');
  box.addClass('year-input');
  box.attribute('maxlength', '4');
  box.attribute('inputmode', 'numeric');
  box.attribute('placeholder', str(years[yearIndex]));

  // si possono scrivere solo cifre
  box.elt.addEventListener('input', function () {
    box.elt.value = box.elt.value.replace(/\D/g, '');
  });
  // Invio: vai all'anno; Esc: annulla
  box.elt.addEventListener('keydown', function (e) {
    if (e.key == 'Enter') { e.preventDefault(); submitYear(); }
    if (e.key == 'Escape') { e.preventDefault(); drawYearBar(); }
  });
  box.elt.focus(); // p5 non ha focus(): serve l'elemento html vero
}

// Invio dentro la casella dell'anno: va a quell'anno, se esiste
function submitYear() {
  let box = select('#yearInput');
  if (box == null) return;
  let typed = box.elt.value.trim();
  let found = isYearText(typed) ? years.indexOf(Number(typed)) : -1; // -1 se l'anno non c'è (per esempio 1999)
  if (found >= 0) changeYear(found);
  else drawYearBar(); // anno non valido: torna al numero
}

// click fuori dalla casella dell'anno: la casella si chiude (event.target è l'elemento su cui hai cliccato)
// i bottoni della barra anni li lasciamo stare: il loro click ridisegna già la barra (se la togliessimo adesso il click andrebbe perso)
function mousePressed(event) {
  // click fuori dalla ricerca: la casella si chiude e il grafico torna come prima (closest cerca #searchBox risalendo dall'elemento cliccato)
  if (searchBox != null && searchBox.hasClass('open') && event.target.closest('#searchBox') == null) closeSearch();

  if (select('#yearInput') == null) return;
  if (event.target.id == 'yearInput' || event.target.closest('.year-button, .year-arrow')) return;
  drawYearBar();
}

// true se il testo è un anno di 4 cifre, per esempio "2015"
function isYearText(text) {
  return /^\d{4}$/.test(text);
}

// tastiera
function keyPressed() {
  // casella dell'anno aperta: Invio per andarci, Esc per annullare
  if (select('#yearInput') != null) return; // Invio ed Esc li gestisce la casella (vedi editYear)

  // frecce: cambiano anno (non se c'è una finestra aperta o se stai scrivendo nella ricerca)
  // document.activeElement è l'elemento html "vero", quindi si confronta con searchInput.elt
  if (dialogIsOpen() || document.activeElement == searchInput.elt) return;
  if (key == 'ArrowLeft') changeYear(yearIndex - 1);
  if (key == 'ArrowRight') changeYear(yearIndex + 1);
}