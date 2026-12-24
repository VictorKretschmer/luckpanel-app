# LuckPanel (app Android)

App do **LuckPanel** para controlar os servidores de Minecraft do LuckCraft pelo celular, gastando o mínimo de internet.

As telas, os ícones, a logo e as imagens de fundo vêm **dentro do app**. Pela internet passam só os dados (status, console, arquivos), compactados. O app conversa com o painel em `https://painel.luckcraft.qd.je` e **exige login nele**: sem uma conta do painel, ninguém controla nada, por isso o código pode ser público.

## O que o app faz

- **Servidores:** lista com status, memória e CPU; ligar, desligar e reiniciar.
- **Console** ao vivo, com envio de comandos e atalhos de comandos.
- **Arquivos:** navegar, editar, criar, renomear, duplicar, compactar, extrair, enviar do celular, baixar e apagar.
- **Plugins:** liga/desliga, apagar, buscar e instalar do Modrinth e do Hangar, ou por link ou arquivo `.jar`.
- **Backups:** criar, restaurar, baixar e apagar.
- **Versão do Minecraft:** Purpur, Paper, Fabric ou Vanilla.
- **Inicialização e Java:** versão do Java, arquivo do servidor, comandos e variáveis.
- **Mapa da seed:** biomas e estruturas, com arrastar e pinça para zoom.
- **Avisos:** servidor que caiu, backups, senhas erradas, IPs bloqueados.
- **Acessos** (admin): quem entrou no site e no painel, com cidade, provedor, gráfico e bloquear IP.
- **Administração** (admin): contas e permissões por servidor, aparência do painel web, e-mail, atividade e desconectar todo mundo.
- **Recursos** (admin): memória, CPU, disco, portas; criar e apagar servidores.
- **Minha conta:** foto, nome, e-mail e senha.
- **Economia de internet:** contador do que o app gastou e opções para gastar menos.
- **Atualização automática:** o app avisa quando sai versão nova e baixa sozinho.

## Como instalar

1. No celular, abra **https://github.com/VictorKretschmer/luckpanel-app/releases/latest**.
2. Toque no arquivo **`LuckPanel-vX.Y.Z.apk`** para baixar.
3. Abra o arquivo baixado. Se o Android pedir, permita **instalar apps desta fonte** (o navegador) e toque em **Instalar**.
4. Abra o app e entre com o seu usuário e senha do painel.

## Como atualizar

Ao abrir, o app confere se tem versão nova (uma consulta de poucos KB). Se tiver, aparece **Atualizar**: ele baixa a versão nova e abre o instalador; é só tocar em **Instalar**. Também dá para conferir em **Mais → Sobre o app → Verificar atualização**.

Todas as versões são assinadas com a mesma chave. Por isso o Android aceita a atualização por cima, sem perder o login.

## Para quem mexe no código

- Casca Android em Kotlin com uma WebView; a interface fica em `app/src/main/assets/www` (HTML, CSS e JavaScript puros, sem bibliotecas).
- Testes da interface: `node --test test/js/*.test.mjs`. Testes do Kotlin: `gradle testDebugUnitTest`.
- Teste no navegador: `python tools/devserver.py <endereço do painel>` e abra `http://127.0.0.1:8770/app/`.
- Uma tag `vX.Y.Z` faz o GitHub montar, assinar e publicar o APK, com as notas de `release-notes/vX.Y.Z.md`.
