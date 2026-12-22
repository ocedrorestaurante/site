/* O Cedro · liga os formulários novos (assets/forms.js) ao Supabase.
 * Usa as mesmas funções do banco que a página de reservas antiga
 * (ver _antigo/reservas.html): criar_reserva e pedir_evento.
 * Precisa de supabase-js e /config.js carregados antes deste arquivo,
 * e precisa vir ANTES de /assets/forms.js.
 */
(function () {
  var sb = supabase.createClient(CFG.url, CFG.key);
  var JA_TEM = 'Já existe uma reserva com esse WhatsApp para esse dia. Para mudar ou cancelar, fale com a gente no WhatsApp.';

  // Erro com aviso: forms.js mostra a mensagem como está (em vez do erro genérico).
  function aviso(msg) { var e = new Error(msg); e.aviso = true; return e; }
  function falhou(data, error) {
    if (data && data.msg) return aviso(data.msg);                         // recusa do criar_reserva / pedir_evento
    if (error && error.code === 'P0001' && error.message) return aviso(error.message); // RAISE EXCEPTION no banco
    return new Error((error && error.message) || 'Falha ao enviar');
  }
  function digitos(s) { return String(s || '').replace(/\D/g, ''); }

  // Trava rápida neste aparelho: o mesmo WhatsApp não reserva duas vezes o mesmo dia.
  // A trava que vale para todo mundo fica no banco (criar_reserva).
  var CHAVE = 'cedro-reservas-feitas';
  function feitas() { try { return JSON.parse(localStorage.getItem(CHAVE)) || []; } catch (e) { return []; } }
  function jaFez(tel, dia) { return feitas().some(function (r) { return r.tel === tel && r.dia === dia; }); }
  function marcar(tel, dia) {
    try {
      var hoje = new Date().toISOString().slice(0, 10);
      var l = feitas().filter(function (r) { return r.dia >= hoje; }); // descarta dias que já passaram
      l.push({ tel: tel, dia: dia });
      localStorage.setItem(CHAVE, JSON.stringify(l));
    } catch (e) { /* navegador sem localStorage: segue só com a trava do banco */ }
  }

  // Diz quais áreas ainda aceitam reserva online nesse dia. Sem resposta, deixa as duas: o banco confere no envio.
  window.areasLivres = async function (dia) {
    var r = await sb.rpc('disponibilidade', { p_dia: dia }), d = r.data;
    return { salao: !d || d.vagas_salao > 0, deck: !d || d.vagas_deck > 0 };
  };

  // dados: {data, pessoas, horario, local, nome, whatsapp, observacao}
  window.enviarReserva = async function (dados) {
    var pessoas = parseInt(dados.pessoas, 10);
    // Igual à página antiga: grupos de 7 ou mais vão para o WhatsApp, sem gravar.
    if (pessoas >= 7) {
      var txt = 'Olá! Quero reservar no O Cedro para um grupo.\nData: ' + dados.data.split('-').reverse().join('/') +
        '\nPessoas: ' + pessoas + '\nHorário: ' + dados.horario + '\nNome: ' + dados.nome + '\nWhatsApp: ' + dados.whatsapp +
        (dados.observacao ? '\nObs.: ' + dados.observacao : '');
      window.open('https://wa.me/' + CFG.wppNum + '?text=' + encodeURIComponent(txt), '_blank', 'noopener');
      return;
    }
    var tel = digitos(dados.whatsapp);
    if (tel.length < 10) throw aviso('Preencha o WhatsApp com DDD.');
    if (jaFez(tel, dados.data)) throw aviso(JA_TEM);
    var r = await sb.rpc('criar_reserva', {
      p_dia: dados.data,
      p_nome: dados.nome,
      p_telefone: dados.whatsapp,
      p_pessoas: pessoas,
      p_horario: dados.horario,
      p_area: dados.local === 'deck' ? 'deck' : 'salao',
      p_obs: dados.observacao || null
    });
    if (r.error || !(r.data && r.data.ok)) throw falhou(r.data, r.error);
    marcar(tel, dados.data);
  };

  // dados: {tipo, data, pessoas, nome, whatsapp, descricao}
  window.enviarEvento = async function (dados) {
    if (digitos(dados.whatsapp).length < 10) throw aviso('Preencha o WhatsApp com DDD.');
    var pessoas = parseInt((String(dados.pessoas).match(/\d+/) || [])[0], 10);
    var r = await sb.rpc('pedir_evento', {
      p_nome: dados.nome,
      p_telefone: dados.whatsapp,
      p_data: dados.data || null,
      p_pessoas: pessoas || null,
      p_tipo: dados.tipo,
      p_obs: dados.descricao || null
    });
    if (r.error || !(r.data && r.data.ok)) throw falhou(r.data, r.error);
  };
})();
