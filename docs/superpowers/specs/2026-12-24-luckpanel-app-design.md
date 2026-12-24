# LuckPanel App (Android): documento do projeto

Data: 24/12/2026 · Repositório: https://github.com/VictorKretschmer/luckpanel-app (público)

## 1. Para que serve

O VictorLuck controla os servidores de Minecraft do LuckCraft pelo **LuckPanel**, um painel web próprio que roda numa VPS (Oracle, Ubuntu) e fica em `https://painel.luckcraft.qd.je`. Ele vai viajar para um lugar com **internet muito fraca** e precisa continuar controlando tudo pelo celular Android.

O painel já funciona no navegador do celular, mas gasta cerca de 2,2 MB a cada abertura. Quase tudo isso é visual: 7 prints de fundo (~1,9 MB), a página sem compactar (~188 KB) e o logo (~52 KB). A parte que importa para controlar os servidores gasta poucos KB.

O objetivo é um **app Android de verdade (APK)** com tudo o que o painel tem e uma interface **pensada para o celular**. Toda a parte visual vem **dentro do APK**, e pela internet passam só os dados.

O usuário é leigo em tecnologia. O app tem que ser fácil de usar com uma mão só e não pode exigir passos técnicos.

## 2. Objetivos

- APK instalável no Android, com as mesmas funções do painel web (lista na seção 7).
- **Gastar o mínimo possível de internet**: nenhum arquivo visual vem da rede; respostas compactadas; atualizações de status só com o app aberto e em intervalos configuráveis.
- Interface adaptada para celular: botões grandes, barra de abas embaixo, menus que sobem de baixo (bottom sheets), poucas digitações.
- Identidade visual do painel: o logo (trevo roxo, `logo.png`), o letreiro "LuckPanel" em SVG próprio, os mesmos ícones desenhados do painel (SVG de traço, sem emojis), tema escuro roxo/verde e as 7 prints de fundo do usuário.
- Login exigido; a sessão no app dura **30 dias**.
- **Atualização automática** a partir das versões publicadas no GitHub (Releases).
- Código público no GitHub; o APK é montado pelo GitHub Actions.
- Aba **Avisos** com o que aconteceu enquanto o app estava fechado.

## 3. O que não é objetivo (por enquanto)

- Notificação com o app fechado (push). Fica para uma versão seguinte, via Firebase Cloud Messaging; a v1 deve deixar isso fácil de ligar depois.
- App de PC. Fica para o futuro, reaproveitando a mesma interface.
- iPhone e Play Store.
- Controlar a VPS quando ela inteira estiver fora do ar. O app só fala com o painel; nesse caso o usuário usa o console da Oracle no navegador.
- Funcionar sem internet. Sem rede, o app mostra os últimos dados conhecidos e avisa que está sem conexão, mas não executa ações.

## 4. O que faria o projeto falhar, mesmo funcionando

- Gastar muita internet: baixar imagens, fontes, música ou scripts pela rede; ficar consultando o servidor em segundo plano; console que baixa o histórico inteiro a cada abertura.
- Perder a chave de assinatura do APK: o Android deixaria de aceitar atualizações.
- Qualquer coisa do painel acessível sem login, ou o app enfraquecer a segurança do painel (CSRF, cookies, permissões por servidor).
- Quebrar o painel web que já funciona no PC.
- Interface do PC espremida na tela do celular.

## 5. Restrições

- **Painel existente**: Python só com a biblioteca padrão, um arquivo (`/opt/luckpanel2/luckpanel.py`), servido pelo próprio Python na porta 443 com certificado Let's Encrypt. O código do painel **não** está neste repositório e continua privado na VPS. As mudanças no painel feitas para o app são aplicadas lá, testadas numa cópia separada antes, sem derrubar os servidores de Minecraft.
- **Login do painel**:
  - cookie `lp_session` (HttpOnly, Secure, `SameSite=Strict`), validade de 7 dias;
  - todo POST exige o cabeçalho `X-LP: 1` e, se houver `Origin`, ela precisa ser igual ao `Host`;
  - cada conta tem papel (admin ou não) e permissões por servidor (`console`, `command`, `files.read`, `files.write`, `files.delete`, `power.*` etc.).
- **API do painel** (JSON):
  - rotas gerais, por exemplo `/api/login`, `/api/me`, `/api/overview`, `/api/account`, `/api/admin/*` (contas, aparência, e-mail, acessos, atividade);
  - rotas por servidor em `/api/s/<uuid>/...` (status, power, command, console, files, plugins, versão, inicialização, backups, mapa, recursos);
  - o console ao vivo é um stream `text/event-stream` em `/api/s/<uuid>/console`.
- **PC do desenvolvedor**: Windows, sem Android Studio, sem Java/SDK do Android e sem Node instalados. O APK precisa ser montado no GitHub Actions.
- **Celular do usuário**: Samsung Galaxy A05s (Android 13 ou mais novo, WebView atualizado pela Play Store). Alvo mínimo do app: Android 8.0 (API 26).

## 6. Formas de construir que foram consideradas

1. **App Android que carrega a interface de dentro do APK (escolhida pelo usuário).** Um app nativo pequeno (Kotlin) com um WebView. A interface móvel (HTML, CSS e JS) e todos os arquivos visuais ficam dentro do APK. Só os dados passam pela internet. A interface fica completa desde a primeira versão, a manutenção é uma só, e a mesma base serve para o app de PC no futuro.
2. **App 100% nativo**, com cada tela refeita em Kotlin/Compose. A aparência é mais "de Android", mas demora muito mais e cria dois sistemas para manter. O consumo de internet seria o mesmo.
3. **Flutter**, celular e PC juntos. Tem o mesmo problema do 2: reescrever tudo e manter duas interfaces.

O usuário escolheu a **1**.

## 7. Como vai funcionar

### 7.1 Estrutura do app

- Projeto Android em Kotlin, um módulo `app`, `minSdk 26`, `targetSdk` atual. Uma única `Activity` com um `WebView` em tela cheia.
- A interface móvel fica em `app/src/main/assets/www/` (`index.html`, `app.css`, `app.js`, `logo.png`, `bg/*.jpg`, ícones e letreiro em SVG), em HTML, CSS e JS puros, sem frameworks e sem passo de build, como o painel.
- **Mesma origem do painel, sem rede para o visual.** O WebView abre `https://painel.luckcraft.qd.je/app/`. Um `WebViewClient.shouldInterceptRequest` responde, a partir dos assets do APK, todo pedido que **não** comece com `/api/`. Os pedidos para `/api/*` seguem pela rede normalmente.
  - Com isso, cookie, `X-LP` e checagem de `Origin` funcionam sem mudar a segurança do painel, e nenhum byte visual vem da internet.
  - Qualquer pedido para outro domínio é bloqueado, exceto a consulta de atualização (7.6) e, se o usuário ligar, imagens de plugins e música.
- **Integrações nativas necessárias:**
  - escolher arquivo para upload (`onShowFileChooser`);
  - baixar arquivo para o celular (`DownloadListener` + `DownloadManager`, enviando o cookie);
  - botão voltar do Android fecha menus e volta de tela antes de sair do app;
  - cópia para a área de transferência;
  - abrir links externos (Discord, mapa) no navegador do celular.
- **Interface JS ↔ nativo** (`@JavascriptInterface`, chamado `LuckApp`): versão do app, verificar e instalar atualização, baixar arquivo, estado da rede (Wi-Fi ou dados móveis).

### 7.2 Telas (seguem os desenhos aprovados na conversa)

- **Login**: logo, letreiro, usuário e senha, botão Entrar. O endereço do painel vem fixo e não aparece como campo editável na v1.
- **Barra de abas principal**: Servidores · Avisos · Acessos (só para admin) · Mais.
- **Servidores**:
  - um cartão por servidor, com estado (ponto verde ou cinza), jogadores, versão, tempo ligado e barra de memória;
  - botões grandes de Ligar, Reiniciar e Desligar, conforme o estado e as permissões;
  - no admin, botão "+" para criar servidor.
- **Dentro de um servidor** (forma B):
  - topo com voltar, nome e Reiniciar/Desligar (ou Ligar) sempre visíveis;
  - barra embaixo com Console · Arquivos · Plugins · Mais;
  - o "Mais" abre Backups, Versão, Mapa, Inicialização (Java e comando), Recursos (admin) e Apagar servidor (admin).
- **Console**:
  - mostra as últimas 100 linhas, com as cores do Minecraft;
  - chips de comandos rápidos (`list`, `save-all`, `say`, `tps`, editáveis);
  - campo de comando com enviar;
  - quando o app vai para segundo plano, o stream fecha; ao voltar, retoma.
- **Arquivos**:
  - lista com ícone por tipo;
  - tocar abre a pasta ou o editor (texto, com salvar);
  - segurar abre um bottom sheet com Editar, Renomear, Duplicar, Compactar/Extrair, Baixar e Apagar (com confirmação);
  - botão "+" com Nova pasta, Novo arquivo e Enviar do celular.
- **Plugins**: instalados (ligar/desligar, apagar), busca no Modrinth e no Hangar filtrada pela versão do servidor, instalar com um toque, instalar por link.
- **Backups**: criar, restaurar (com confirmação), baixar, apagar.
- **Versão**: tipo (Purpur, Paper, Fabric, Vanilla) e versão, com o aviso de que desliga o servidor.
- **Inicialização**: Java (8–25), memória, flags e comando de início (LuckLauncher).
- **Mapa**: o mesmo mapa de biomas e estruturas do painel, com arrastar e pinça para zoom. As imagens do mapa vêm da rede e o app guarda as já vistas.
- **Acessos** (admin):
  - os mesmos números do painel: agora, hoje, robôs, logins e senhas erradas;
  - gráfico por dia, mês e ano;
  - rankings de países, cidades, provedores, aparelhos e de onde vieram;
  - lista "Quem entrou" com filtros e busca;
  - detalhe do IP num bottom sheet, com copiar, bloquear e desbloquear;
  - lista de IPs bloqueados.
- **Avisos**: linha do tempo do que aconteceu desde a última vez que o app foi aberto (7.4), com marcador de "novo".
- **Mais**:
  - Minha conta: foto, nome, e-mail e trocar senha;
  - Admin: contas e permissões, aparência, e-mail (SMTP), atividade, sessões;
  - Economia de internet (7.3);
  - Sobre (versão do app e verificar atualização);
  - Sair.

### 7.3 Economia de internet

- Nenhum arquivo visual vem da rede: fontes do sistema, ícones em SVG embutido e as 7 prints dentro do APK.
- **Modo econômico ligado por padrão**:
  - status atualizado a cada 30 s (opções: 15 s, 30 s, 60 s, manual), **só com o app na tela**;
  - console limitado a 100 linhas;
  - fotos de perfil e ícones de plugins desligados (mostra as iniciais);
  - música desligada.
- Com dados móveis, o intervalo padrão sobe para 60 s.
- O app guarda o último status, a última lista de arquivos aberta e o último resumo de acessos, e mostra esses dados na hora ao abrir, enquanto busca os novos.
- **Contador de internet**: o JS soma o tamanho das respostas da API (aproximado) por dia e por mês e mostra na tela de Economia.
- **Pedidos com repetição**: tempo limite de 20 s, nova tentativa automática para leituras, nunca para ações (ligar, desligar, apagar), e mensagens claras de "sem conexão".

### 7.4 Mudanças no painel (na VPS) para o app

1. **Compactar respostas**: respostas JSON e de texto de `/api/*` com mais de 1 KB vão em gzip quando o pedido aceitar. O stream do console continua sem compactação.
2. **Sessão de 30 dias para o app**: `POST /api/login` aceita `"app": true` e, nesse caso, cria a sessão com validade de 30 dias e marca que ela é do app (aparece assim na lista de sessões do admin). O cookie continua igual.
3. **Avisos**: o painel passa a guardar eventos num arquivo com rotação, por 30 dias:
   - servidor caiu e foi religado sozinho;
   - servidor ligou ou desligou, e por quem;
   - backup criado ou com falha;
   - disco acima de 90%;
   - login de conta, com IP e cidade;
   - IP com 5 ou mais senhas erradas em 10 min;
   - IP bloqueado.

   Rota nova `GET /api/events?since=<id>`. O admin vê tudo; quem não é admin vê só os eventos dos servidores a que tem acesso. Isso também é a base do push no futuro.
4. **Console mais leve**: `GET /api/s/<uuid>/console` aceita `?tail=100`, para mandar só as últimas N linhas no começo.
5. **Status de todos os servidores numa chamada só**: a rota que a tela inicial usa (`/api/overview` ou nova) devolve estado, jogadores, memória e versão de todos os servidores permitidos, para não fazer um pedido por servidor.

Nenhuma dessas mudanças afeta o painel web. Cada uma é testada na cópia de testes do painel antes de ir para produção.

### 7.5 Montagem e publicação (GitHub Actions)

- Workflow `build.yml`:
  - **em todo push**: monta um APK de teste (debug) e guarda como artefato;
  - **em toda tag `vX.Y.Z`**: monta o APK de release assinado e cria um **GitHub Release** com o arquivo `LuckPanel-vX.Y.Z.apk`.
- O `versionName` vem da tag e o `versionCode` é derivado dela (`X*10000 + Y*100 + Z`).
- **Chave de assinatura**:
  - gerada uma única vez no PC do desenvolvedor (`keytool`, RSA 4096, validade de 30 anos);
  - guardada como *secrets* do repositório (keystore em base64, senhas e alias);
  - **uma cópia vai para o usuário guardar junto com as chaves da VPS**;
  - nunca entra no código.

### 7.6 Atualização automática

- Ao abrir o app, no máximo uma vez a cada 6 h, ele consulta `https://api.github.com/repos/VictorKretschmer/luckpanel-app/releases/latest` (poucos KB) e compara com a própria versão.
- Se tiver versão nova:
  - aparece um aviso **"Nova versão X.Y.Z — Atualizar"** com o tamanho do arquivo e as novidades (texto do Release);
  - em dados móveis, o app avisa antes de baixar;
  - ele baixa o APK do Release com o `DownloadManager`, confere que o arquivo bate com o tamanho anunciado e abre o instalador do Android (`FileProvider` + `REQUEST_INSTALL_PACKAGES`);
  - na primeira vez, o Android pede ao usuário para permitir "instalar apps desta fonte"; o app explica isso numa tela simples.
- Não existe atualização 100% silenciosa fora da Play Store: o usuário sempre toca em "Instalar".
- "Verificar atualização" também fica em Mais → Sobre.

### 7.7 Segurança

- O app não guarda a senha. Só o cookie de sessão, no `CookieManager` do WebView.
- Tela de login protegida contra captura (`FLAG_SECURE`) quando o campo de senha estiver visível.
- O WebView só navega em `painel.luckcraft.qd.je`. Links para outros domínios abrem no navegador do celular.
- Nada de `addJavascriptInterface` exposto a páginas de fora.
- O código é público: nenhuma senha, token ou chave no repositório. Os segredos ficam nos *secrets* do GitHub.

## 8. Ordem de entrega

O usuário pediu **todas as funções da seção 7** já na primeira entrega, o mais rápido possível. A única exceção é a notificação com o app fechado, que ele deixou para depois.

Para chegar rápido ao celular e não depender de tudo ficar pronto de uma vez:

1. **Primeiro**:
   - estrutura do app, montagem no GitHub, assinatura e **atualização automática**;
   - login, Servidores e Console;
   - publicar como `v0.1.0` e instalar no celular.

   A partir daí, toda melhoria chega pelo próprio app.
2. **Em seguida, na mesma rodada de trabalho**, cada parte vira uma versão nova:
   - Arquivos, Acessos, Avisos e Economia (com as mudanças 1 a 5 no painel);
   - Plugins, Backups, Versão, Inicialização e Mapa;
   - Recursos, criar e apagar servidor, Admin e Minha conta.
3. **`v1.0.0`**: todas as funções da seção 7.
4. **Depois**: notificação com o app fechado (Firebase) e app de PC.

## 9. Decidido pelo usuário

- APK de verdade, com a forma 1 (interface dentro do APK, dados pela rede).
- Interface adaptada ao celular, com a forma B de navegação dentro do servidor.
- A sua logo, as letras do LuckPanel e ícones próprios, sem emojis.
- Acessos com IPs, região e todos os detalhes, como no PC.
- Atualização automática pelo GitHub; código público, exigindo login.
- Notificação com o app fechado depois; na v1, Avisos ao abrir o app.
- Repositório `VictorKretschmer/luckpanel-app`, público (já criado).

## 10. Respostas às dúvidas da revisão

- **Desenhos aprovados**: ficam em `docs/mockups/telas-v2.html` (abrir no navegador), com o `logo.png` ao lado. A seção 7.2 segue esses desenhos.
- **Arquivos visuais do APK** (decisão de quem constrói):
  - o `logo.png` e as 7 prints de fundo são copiados do painel na VPS (`/opt/luckpanel2/` e `/var/lib/luckpanel/backgrounds/`). As prints são do próprio usuário, que autorizou o uso no painel;
  - os ícones SVG e o letreiro saem do `index.html` do painel (objeto `ICONS`) e do gerador `wordmark.py`;
  - tudo isso é copiado para `app/src/main/assets/www/`.
- **Cópia de testes do painel**: já existe um roteiro que monta uma cópia separada na própria VPS (`/opt/luckpanel2-test` + `/var/lib/luckpanel-test`), em `127.0.0.1:8099`, acessada por túnel SSH. As mudanças da 7.4 são testadas nela com `curl` e pelo navegador, e só depois vão para produção.
  - **Decisão de quem constrói**: as mudanças são todas compatíveis com o painel atual, então o app não precisa de um seletor de endereço de testes. Ele é testado direto contra a produção, depois que as rotas novas estiverem publicadas.
- **Reiniciar o painel é seguro**: os servidores de Minecraft rodam em containers Docker próprios (`lp-<uuid>`), não como filhos do painel. Reiniciar o `luckpanel` não derruba os jogos; isso já foi feito várias vezes sem queda.
  - Publicação em produção: o próprio desenvolvedor publica depois dos testes, sempre com cópia de segurança (`*.antes-<nome>`), como nas mudanças anteriores.
- **Chave de assinatura** (decisão de quem constrói):
  - instalar um JDK no PC do desenvolvedor só para usar o `keytool`, por exemplo o Microsoft OpenJDK 17 via `winget`;
  - gerar o arquivo `luckpanel-release.jks` no PC e enviar para os *secrets* do GitHub com `gh secret set`. Nunca gerar no GitHub Actions, porque o repositório é público;
  - entregar ao usuário o arquivo e as senhas, para ele guardar junto com as chaves SSH da VPS (pendrive ou gerenciador de senhas). A cópia no PC fica fora do repositório.

## 11. Deixado para quem constrói

- Organização interna do JS e do Kotlin.
- Detalhes de animações leves (respeitando "reduzir movimento").
- Formato exato do arquivo de eventos e da rota de status em lote, desde que respeitem 7.4.
- Ícone do app no Android (adaptive icon gerado a partir do `logo.png`).
