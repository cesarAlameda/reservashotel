const form = document.getElementById('form');
const box = document.getElementById('problem');
const button = form.querySelector('button');
const texts = {
  invalid: 'La dirección no es válida. Escriba, por ejemplo, 192.168.1.20 o reservas.mihotel.es.',
  down: 'El servidor no responde. Compruebe que está encendido y que este equipo está en la misma red.',
};

function show(problem, field) {
  box.hidden = !problem;
  box.textContent = texts[problem] ?? '';
  for (const input of [form.main, form.other]) input.setAttribute('aria-invalid', String(problem === 'invalid' && input.name === field));
  if (field) form[field].focus();
}

window.servers.read().then((saved) => {
  form.main.value = saved?.main ?? '';
  form.other.value = saved?.other ?? '';
});
show(new URLSearchParams(location.search).get('problem'));

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  button.disabled = true;
  button.textContent = 'Conectando…';
  const answer = await window.servers.save({ main: form.main.value, other: form.other.value });
  button.disabled = false;
  button.textContent = 'Conectar';
  if (answer) show(answer.problem, answer.field);
});
