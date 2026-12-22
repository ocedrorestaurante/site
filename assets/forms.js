/* O Cedro · formulários de reserva e evento
 *
 * Para ligar ao Supabase (ou ao que o site já usa), defina antes deste arquivo:
 *   window.enviarReserva = async function (dados) { ... }   // dados: {data, pessoas, horario, local, nome, whatsapp, observacao}
 *   window.enviarEvento  = async function (dados) { ... }   // dados: {tipo, data, pessoas, nome, whatsapp, descricao}
 * A função deve terminar sem erro quando der certo, ou lançar um erro quando falhar.
 * Enquanto elas não existirem, o pedido abre o WhatsApp do O Cedro já preenchido.
 */
(function () {
  var WHATS = '5517997326503';
  var SEM = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
  var MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

  function grupos(form) {
    [].forEach.call(form.querySelectorAll('.chips[data-name]'), function (g) {
      var input = form.querySelector('input[name="' + g.dataset.name + '"]');
      g.addEventListener('click', function (e) {
        var b = e.target.closest('.chip'); if (!b) return;
        [].forEach.call(g.querySelectorAll('.chip'), function (c) { c.setAttribute('aria-pressed', c === b); });
        input.value = b.dataset.v;
        form.dispatchEvent(new Event('change'));
      });
    });
  }
  function dados(form) { var o = {}; new FormData(form).forEach(function (v, k) { o[k] = String(v).trim(); }); return o; }
  function erro(el, msg) { el.textContent = msg; el.hidden = !msg; }
  function whats(texto) { window.open('https://wa.me/' + WHATS + '?text=' + encodeURIComponent(texto), '_blank', 'noopener'); }
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function dataBonita(s) { if (!s) return ''; var p = s.split('-'); var d = new Date(+p[0], +p[1] - 1, +p[2]); return SEM[d.getDay()].charAt(0) + SEM[d.getDay()].slice(1).toLowerCase() + ', ' + d.getDate() + ' ' + MES[d.getMonth()]; }

  window.CedroForms = {
    reserva: function () {
      var f = document.getElementById('f-reserva'); if (!f) return;
      var caixa = document.getElementById('dias'), inData = f.querySelector('[name=data]');
      var hoje = new Date(); hoje.setHours(12, 0, 0, 0);
      for (var i = 0, n = 0; n < 12 && i < 14; i++) { // banco aceita até 2 semanas (criar_reserva)
        var d = new Date(hoje.getTime() + i * 864e5), wd = d.getDay();
        if (wd < 2) continue; // fecha domingo e segunda
        var b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.dataset.v = iso(d);
        b.style.cssText = 'flex:none;display:flex;flex-direction:column;align-items:center;gap:4px;width:68px;padding:10px 0';
        b.innerHTML = '<span style="font-size:12px;letter-spacing:.12em">' + (i === 0 ? 'HOJE' : SEM[wd]) + '</span><span style="font-family:var(--serif);font-size:30px;line-height:1">' + d.getDate() + '</span><span style="font-size:12px">' + MES[d.getMonth()] + '</span>';
        b.setAttribute('aria-pressed', n === 0); if (n === 0) inData.value = b.dataset.v;
        caixa.appendChild(b); n++;
      }
      caixa.classList.add('chips'); caixa.style.flexWrap = 'nowrap'; caixa.dataset.name = 'data';
      grupos(f);
      var p = f.querySelector('[name=pessoas]'), out = document.getElementById('pessoas-v');
      function setP(v) { v = Math.max(1, Math.min(20, v)); p.value = v; out.textContent = v; resumo(); }
      document.getElementById('menos').onclick = function () { setP(+p.value - 1); };
      document.getElementById('mais').onclick = function () { setP(+p.value + 1); };
      var r = document.getElementById('resumo');
      function texto() { var o = dados(f); return dataBonita(o.data) + ' · ' + o.pessoas + (o.pessoas === '1' ? ' pessoa' : ' pessoas') + ' · ' + o.horario.replace(':', 'h') + ' · ' + (o.local === 'deck' ? 'deck' : 'salão interno'); }
      function resumo() { r.textContent = texto(); }
      f.addEventListener('change', resumo); resumo();
      // Área sem reserva online nesse dia (cheia ou parada pela equipe): desliga o botão e explica.
      var bSal = f.querySelector('[data-name=local] [data-v=salao]'), bDeck = f.querySelector('[data-name=local] [data-v=deck]');
      var avisoArea = document.getElementById('aviso-area'), txtArea = document.getElementById('aviso-area-txt'), diaVisto = '', trocou = '';
      async function verAreas() {
        var dia = inData.value; if (dia === diaVisto || typeof window.areasLivres !== 'function') return;
        diaVisto = dia; var a = { salao: true, deck: true };
        try { a = await window.areasLivres(dia); } catch (x) { /* o banco confere no envio */ }
        if (dia !== inData.value) return; // a pessoa já escolheu outro dia
        [[bSal, a.salao], [bDeck, a.deck]].forEach(function (p) { p[0].disabled = !p[1]; p[0].style.opacity = p[1] ? '' : '.45'; });
        avisoArea.hidden = a.salao && a.deck;
        txtArea.textContent = !a.salao && !a.deck ? 'As reservas online para essa noite estão encerradas. Você pode escolher outro dia ou'
          : !a.salao ? 'As reservas online do salão interno estão encerradas para essa noite. Você pode reservar no deck ou'
          : 'As reservas online do deck estão encerradas para essa noite. Você pode reservar no salão interno ou';
        var local = f.querySelector('[name=local]').value;
        if (trocou && a[trocou]) { var b = trocou === 'salao' ? bSal : bDeck; trocou = ''; b.click(); }
        else if (!a[local] && a[local === 'salao' ? 'deck' : 'salao']) { trocou = local; (local === 'salao' ? bDeck : bSal).click(); }
      }
      f.addEventListener('change', verAreas); verAreas();
      var er = document.getElementById('erro-r');
      f.addEventListener('submit', async function (e) {
        e.preventDefault(); var o = dados(f);
        if (!o.nome || !o.whatsapp) { erro(er, 'Preencha seu nome e WhatsApp.'); return; }
        erro(er, '');
        var btn = f.querySelector('[type=submit]'); btn.disabled = true;
        try {
          if (typeof window.enviarReserva === 'function') await window.enviarReserva(o);
          else whats('Olá! Quero reservar uma mesa no O Cedro.\n' + texto() + '\nNome: ' + o.nome + '\nWhatsApp: ' + o.whatsapp + (o.observacao ? '\nObs.: ' + o.observacao : ''));
          document.getElementById('ok-resumo').textContent = texto();
          f.hidden = true; document.getElementById('ok-r').classList.add('on'); window.scrollTo({ top: 0 });
        } catch (x) { erro(er, x && x.aviso ? x.message : 'Não conseguimos enviar agora. Tente de novo ou chame no WhatsApp.'); } // x.aviso: mensagem do banco ou do envios.js
        btn.disabled = false;
      });
    },
    evento: function () {
      var f = document.getElementById('f-evento'); if (!f) return;
      grupos(f);
      var er = document.getElementById('erro-e');
      f.addEventListener('submit', async function (e) {
        e.preventDefault(); var o = dados(f);
        if (!o.nome || !o.whatsapp) { erro(er, 'Preencha seu nome e WhatsApp.'); return; }
        erro(er, '');
        var btn = f.querySelector('[type=submit]'); btn.disabled = true;
        try {
          if (typeof window.enviarEvento === 'function') await window.enviarEvento(o);
          else whats('Olá! Quero saber sobre eventos no O Cedro.\nTipo: ' + o.tipo + (o.data ? '\nData: ' + dataBonita(o.data) : '') + (o.pessoas ? '\nPessoas: ' + o.pessoas : '') + '\nNome: ' + o.nome + '\nWhatsApp: ' + o.whatsapp + (o.descricao ? '\n' + o.descricao : ''));
          f.hidden = true; document.getElementById('ok-e').classList.add('on'); window.scrollTo({ top: 0 });
        } catch (x) { erro(er, x && x.aviso ? x.message : 'Não conseguimos enviar agora. Tente de novo ou chame no WhatsApp.'); } // x.aviso: mensagem do banco ou do envios.js
        btn.disabled = false;
      });
    }
  };
})();
