// Base inicial de cidades. Cada registro usa um identificador IANA (não um UTC fixo),
// permitindo que o navegador aplique regras de horário de verão quando existirem.
const CITIES = [
  {name:"Salvador", country:"Brasil", zone:"America/Bahia", lon:-38.50},
  {name:"São Paulo", country:"Brasil", zone:"America/Sao_Paulo", lon:-46.63},
  {name:"Rio de Janeiro", country:"Brasil", zone:"America/Sao_Paulo", lon:-43.20},
  {name:"Brasília", country:"Brasil", zone:"America/Sao_Paulo", lon:-47.93},
  {name:"Manaus", country:"Brasil", zone:"America/Manaus", lon:-60.02},
  {name:"Rio Branco", country:"Brasil", zone:"America/Rio_Branco", lon:-67.81},
  {name:"Fernando de Noronha", country:"Brasil", zone:"America/Noronha", lon:-32.43},
  {name:"Florianópolis", country:"Brasil", zone:"America/Sao_Paulo", lon:-48.55},
  {name:"Lisboa", country:"Portugal", zone:"Europe/Lisbon", lon:-9.14},
  {name:"Londres", country:"Reino Unido", zone:"Europe/London", lon:-0.12},
  {name:"Paris", country:"França", zone:"Europe/Paris", lon:2.35},
  {name:"Madri", country:"Espanha", zone:"Europe/Madrid", lon:-3.70},
  {name:"Roma", country:"Itália", zone:"Europe/Rome", lon:12.50},
  {name:"Berlim", country:"Alemanha", zone:"Europe/Berlin", lon:13.40},
  {name:"Atenas", country:"Grécia", zone:"Europe/Athens", lon:23.73},
  {name:"Moscou", country:"Rússia", zone:"Europe/Moscow", lon:37.62},
  {name:"Dubai", country:"Emirados Árabes", zone:"Asia/Dubai", lon:55.27},
  {name:"Mumbai", country:"Índia", zone:"Asia/Kolkata", lon:72.88},
  {name:"Bangkok", country:"Tailândia", zone:"Asia/Bangkok", lon:100.50},
  {name:"Singapura", country:"Singapura", zone:"Asia/Singapore", lon:103.82},
  {name:"Hong Kong", country:"Hong Kong", zone:"Asia/Hong_Kong", lon:114.17},
  {name:"Pequim", country:"China", zone:"Asia/Shanghai", lon:116.40},
  {name:"Tóquio", country:"Japão", zone:"Asia/Tokyo", lon:139.69},
  {name:"Seul", country:"Coreia do Sul", zone:"Asia/Seoul", lon:126.98},
  {name:"Sydney", country:"Austrália", zone:"Australia/Sydney", lon:151.21},
  {name:"Auckland", country:"Nova Zelândia", zone:"Pacific/Auckland", lon:174.76},
  {name:"Honolulu", country:"Estados Unidos", zone:"Pacific/Honolulu", lon:-157.86},
  {name:"Los Angeles", country:"Estados Unidos", zone:"America/Los_Angeles", lon:-118.24},
  {name:"Denver", country:"Estados Unidos", zone:"America/Denver", lon:-104.99},
  {name:"Chicago", country:"Estados Unidos", zone:"America/Chicago", lon:-87.63},
  {name:"Nova York", country:"Estados Unidos", zone:"America/New_York", lon:-74.01},
  {name:"Toronto", country:"Canadá", zone:"America/Toronto", lon:-79.38},
  {name:"Cidade do México", country:"México", zone:"America/Mexico_City", lon:-99.13},
  {name:"Bogotá", country:"Colômbia", zone:"America/Bogota", lon:-74.08},
  {name:"Lima", country:"Peru", zone:"America/Lima", lon:-77.04},
  {name:"Santiago", country:"Chile", zone:"America/Santiago", lon:-70.67},
  {name:"Buenos Aires", country:"Argentina", zone:"America/Argentina/Buenos_Aires", lon:-58.38},
  {name:"Joanesburgo", country:"África do Sul", zone:"Africa/Johannesburg", lon:28.05},
  {name:"Cairo", country:"Egito", zone:"Africa/Cairo", lon:31.24},
  {name:"Nairóbi", country:"Quênia", zone:"Africa/Nairobi", lon:36.82}
];

const $ = id => document.getElementById(id);
const pad = n => String(n).padStart(2, "0");
const formatterCache = new Map();

function formatter(zone) {
  if (!formatterCache.has(zone)) {
    formatterCache.set(zone, new Intl.DateTimeFormat("en-GB", {
      timeZone: zone, year:"numeric", month:"2-digit", day:"2-digit",
      hour:"2-digit", minute:"2-digit", second:"2-digit", hourCycle:"h23"
    }));
  }
  return formatterCache.get(zone);
}
function partsInZone(date, zone) {
  const parts = formatter(zone).formatToParts(date);
  const obj = {};
  for (const p of parts) if (p.type !== "literal") obj[p.type] = Number(p.value);
  // Em alguns ambientes, meia-noite pode ser formatada como 24:00.
  if (obj.hour === 24) obj.hour = 0;
  return obj;
}
function offsetMinutesAt(date, zone) {
  const p = partsInZone(date, zone);
  const asUTC = Date.UTC(p.year, p.month-1, p.day, p.hour, p.minute, p.second);
  return Math.round((asUTC - date.getTime()) / 60000);
}
function formatOffset(minutes) {
  const sign = minutes < 0 ? "−" : "+";
  const abs = Math.abs(minutes);
  return `UTC${sign}${pad(Math.floor(abs/60))}:${pad(abs%60)}`;
}
function formatDate(date, zone) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone:zone, weekday:"long", day:"2-digit", month:"long", year:"numeric"
  }).format(date);
}
function formatTime(date, zone) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone:zone, hour:"2-digit", minute:"2-digit", hourCycle:"h23"
  }).format(date);
}
function localInputParts(value) {
  if (!value) throw new Error("Informe a data e o horário.");
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
  if (!m) throw new Error("Data ou horário inválido.");
  const [year, month, day, hour, minute] = m.slice(1).map(Number);
  const check = new Date(Date.UTC(year, month-1, day, hour, minute));
  if (check.getUTCFullYear()!==year || check.getUTCMonth()!==month-1 ||
      check.getUTCDate()!==day || check.getUTCHours()!==hour || check.getUTCMinutes()!==minute) {
    throw new Error("A data informada não existe.");
  }
  return {year, month, day, hour, minute};
}
// Interpreta uma data/hora de relógio local em uma zona IANA e retorna o instante UTC.
// A iteração resolve a diferença de offset sem depender do fuso configurado no computador.
function localDateTimeToInstant(value, zone) {
  const p = localInputParts(value);
  const wallAsUTC = Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute);
  let guess = wallAsUTC;
  for (let i=0; i<5; i++) {
    const offset = offsetMinutesAt(new Date(guess), zone);
    const next = wallAsUTC - offset*60000;
    if (next === guess) break;
    guess = next;
  }
  const instant = new Date(guess);
  const actual = partsInZone(instant, zone);
  if (actual.year!==p.year || actual.month!==p.month || actual.day!==p.day ||
      actual.hour!==p.hour || actual.minute!==p.minute) {
    throw new Error("Esse horário local não existe nessa cidade por causa da mudança de horário oficial (por exemplo, início do horário de verão). Escolha outro horário.");
  }
  return instant;
}
function cityByZone(zone) { return CITIES.find(c=>c.zone===zone); }
function cityLabel(c) { return `${c.name} — ${c.country}`; }
function fillCitySelect(id, selectedZone) {
  const select = $(id);
  select.innerHTML = "";
  CITIES.forEach(c => {
    const option = document.createElement("option");
    option.value = c.zone;
    option.textContent = cityLabel(c);
    select.appendChild(option);
  });
  if (selectedZone) select.value = selectedZone;
}
function showError(id, message) {
  $(id).innerHTML = `<div class="error">${escapeHTML(message)}</div>`;
}
function escapeHTML(text) {
  return String(text).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function resultCard(title, main, lines) {
  return `<div class="result-title">${escapeHTML(title)}</div>
    <div class="result-main">${escapeHTML(main)}</div>
    ${lines.map(line=>`<div class="result-line">${line}</div>`).join("")}`;
}
function cityOffsetText(instant, zone) {
  return formatOffset(offsetMinutesAt(instant, zone));
}

function calculateLongitude() {
  try {
    const magnitude = Number($("longitude-value").value);
    const hemisphere = $("longitude-hemisphere").value;
    if (!Number.isFinite(magnitude) || magnitude < 0 || magnitude > 180) throw new Error("Informe uma longitude entre 0° e 180°.");
    const signedLongitude = magnitude * (hemisphere === "W" ? -1 : 1);
    const reference = new Date($("longitude-datetime").value + ":00Z");
    if (Number.isNaN(reference.getTime())) throw new Error("Informe uma data e um horário UTC válidos.");

    // Convenção teórica: meridiano central mais próximo, a cada 15 graus.
    const standardHours = Math.round(signedLongitude / 15);
    const standardMinutes = standardHours * 60;
    // Horário solar médio: 4 minutos por grau, sem arredondamento para hora inteira.
    const solarMinutes = Math.round(signedLongitude * 4);
    const standardInstant = new Date(reference.getTime() + standardMinutes*60000);
    const solarInstant = new Date(reference.getTime() + solarMinutes*60000);
    const cityName = $("longitude-city").selectedOptions[0]?.textContent;
    $("longitude-result").innerHTML = `
      ${resultCard("Fuso padrão UTC para essa longitude", `${formatOffset(standardMinutes)}`,
        [`Meridiano central convencional: <strong>${Math.abs(standardHours)*15}° ${standardHours<0?"Oeste":"Leste"}</strong>.`,
         `Horário pelo fuso padrão: <strong>${formatDate(standardInstant,"UTC")} às ${formatTime(standardInstant,"UTC")}</strong> (data e hora UTC convertidas).`])}
      <div class="result-divider"></div>
      ${resultCard("Horário solar médio por cálculo da longitude", `${formatOffset(solarMinutes)}`,
        [`Cálculo: <strong>${magnitude.toFixed(2).replace(".",",")}° × 4 minutos = ${Math.abs(solarMinutes)} minutos</strong> ${hemisphere==="W"?"a oeste (subtrair)":"a leste (somar)"} de Greenwich.`,
         `Horário solar médio calculado: <strong>${formatDate(solarInstant,"UTC")} às ${formatTime(solarInstant,"UTC")}</strong>.`])}
      ${cityName && !cityName.startsWith("Escolha") ? `<div class="result-divider"></div><div class="result-line">Cidade selecionada: <strong>${escapeHTML(cityName)}</strong>. O fuso civil oficial pode ser diferente dos dois resultados geográficos acima.</div>` : ""}
      <div class="result-divider"></div><div class="result-line">Referência utilizada: <strong>${formatDate(reference,"UTC")} às ${formatTime(reference,"UTC")} UTC</strong>.</div>`;
  } catch (error) { showError("longitude-result", error.message); }
}

function calculateCities() {
  try {
    const from = $("from-city").value, to = $("to-city").value;
    const instant = localDateTimeToInstant($("city-datetime").value, from);
    const fromCity = cityByZone(from), toCity = cityByZone(to);
    const fromOffset = cityOffsetText(instant, from), toOffset = cityOffsetText(instant, to);
    $("cities-result").innerHTML = resultCard(
      `${fromCity.name} → ${toCity.name}`,
      `${formatTime(instant,to)} · ${formatDate(instant,to)}`,
      [`Em <strong>${escapeHTML(fromCity.name)}</strong>: ${formatTime(instant,from)} de ${formatDate(instant,from)} (${fromOffset}).`,
       `Em <strong>${escapeHTML(toCity.name)}</strong>: ${formatTime(instant,to)} de ${formatDate(instant,to)} (${toOffset}).`,
       `Diferença nesse instante: <strong>${toOffset} em relação a UTC</strong> versus ${fromOffset} na origem.`]);
  } catch (error) { showError("cities-result", error.message); }
}

function calculateTrip() {
  try {
    const from = $("departure-city").value, to = $("arrival-city").value;
    const hours = Number($("duration-hours").value);
    const minutes = Number($("duration-minutes").value);
    if (!Number.isInteger(hours) || hours < 0 || !Number.isInteger(minutes) || minutes < 0 || minutes > 59) {
      throw new Error("Informe uma duração válida: horas inteiras e minutos entre 0 e 59.");
    }
    if (hours*60+minutes <= 0) throw new Error("A duração da viagem precisa ser maior que zero.");
    const departure = localDateTimeToInstant($("departure-datetime").value, from);
    const arrival = new Date(departure.getTime() + (hours*60+minutes)*60000);
    const fromCity = cityByZone(from), toCity = cityByZone(to);
    const departureOffset = cityOffsetText(departure,from), arrivalOffset = cityOffsetText(arrival,to);
    $("trip-result").innerHTML = `
      ${resultCard("Data e horário local de chegada", `${formatTime(arrival,to)} · ${formatDate(arrival,to)}`,
        [`Partida de <strong>${escapeHTML(fromCity.name)}</strong>: ${formatTime(departure,from)} de ${formatDate(departure,from)} (${departureOffset}).`,
         `Duração informada: <strong>${hours}h ${pad(minutes)}min</strong>.`,
         `Chegada em <strong>${escapeHTML(toCity.name)}</strong>: ${formatTime(arrival,to)} de ${formatDate(arrival,to)} (${arrivalOffset}).`])}
      <div class="result-divider"></div>
      <div class="result-line">Instante de chegada convertido a partir de UTC: <strong>${arrival.toISOString().replace("T"," ").slice(0,16)} UTC</strong>.</div>`;
  } catch (error) { showError("trip-result", error.message); }
}

function init() {
  const citySelect = $("longitude-city");
  CITIES.forEach(c => {
    const option = document.createElement("option");
    option.value = c.name; option.textContent = cityLabel(c); citySelect.appendChild(option);
  });
  fillCitySelect("from-city","America/Bahia");
  fillCitySelect("to-city","Asia/Tokyo");
  fillCitySelect("departure-city","America/Bahia");
  fillCitySelect("arrival-city","Asia/Tokyo");

  citySelect.addEventListener("change", () => {
    const city = CITIES.find(c=>c.name===citySelect.value);
    if (!city) return;
    $("longitude-value").value = Math.abs(city.lon).toFixed(2);
    $("longitude-hemisphere").value = city.lon < 0 ? "W" : "E";
  });
  document.querySelectorAll(".tab-button").forEach(button => {
    button.addEventListener("click", () => {
      document.querySelectorAll(".tab-button").forEach(b=>b.classList.toggle("active",b===button));
      document.querySelectorAll(".panel").forEach(p=>p.classList.toggle("active",p.id===`panel-${button.dataset.tab}`));
    });
  });
  $("calculate-longitude").addEventListener("click",calculateLongitude);
  $("calculate-cities").addEventListener("click",calculateCities);
  $("calculate-trip").addEventListener("click",calculateTrip);
}
document.addEventListener("DOMContentLoaded",init);
