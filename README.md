# 442 fixa

O 442 fixa é um aplicativo para Windows que permite desenhar uma mira fixa e exibi-la no centro da tela enquanto você joga FiveM. Esta é a versão **2.1.5** do aplicativo, com editor em português, sobreposição externa e atualização automática.

## Instalação e atualizações automáticas

Baixe o instalador do Windows na página de [versões oficiais do 442](https://github.com/442-Dlls/442-fixa/releases/latest). Quem possui uma edição anterior sem atualizador precisa instalar essa versão uma vez.

Depois da instalação, o 442 consulta o GitHub quando abre e a cada hora enquanto estiver em execução. Ele baixa novas versões estáveis em segundo plano e, quando o FiveM estiver fechado, aguarda 30 segundos, salva suas preferências, instala a atualização e reabre o aplicativo. Você pode acompanhar o estado pelo ícone na bandeja do Windows.

## Compatibilidade com o FiveM

| Modo de exibição | Sobreposição do 442 |
| --- | --- |
| Janela ou tela cheia sem bordas | Modos indicados para usar a mira do 442 |
| Tela cheia exclusiva (*fullscreen exclusive*) | A sobreposição não é compatível |

O 442 desenha em uma janela transparente do Windows que deixa os cliques passarem para o jogo. Ele roda na bandeja do sistema, separado do FiveM. O aplicativo não altera arquivos do GTA V ou do FiveM nem precisa de ReShade ou Script Hook V. Para entender a diferença entre os modos de exibição, veja a [documentação do DXGI da Microsoft](https://learn.microsoft.com/en-us/windows/win32/direct3ddxgi/for-best-performance--use-dxgi-flip-model).

O modo **Tela cheia exclusiva · mira do FiveM** em **Visuais** usa um recurso separado. Ele copia comandos para você colar no console **F8** e depende de a mira nativa estar disponível no seu cliente e servidor. A aparência de formas personalizadas pode variar nessa conversão. A compatibilidade com servidores específicos e níveis de Pure Mode não foi certificada.

## Executar pelo código-fonte

Você precisa de Windows x64, [Node.js](https://nodejs.org/) 22.12 ou superior com npm e do compilador C# do .NET Framework do Windows. O `npm ci` instala o Electron e o `npm start` compila o detector do FiveM antes de abrir o painel. Feche uma instância já aberta do 442 pelo ícone da bandeja antes de iniciar a cópia do repositório.

```powershell
git clone https://github.com/442-Dlls/442-fixa.git
cd 442-fixa
npm ci
npm start
```

## Como usar

1. Em **Mira**, ative **Mira personalizada** e ajuste a forma até a prévia ficar como você deseja.
2. Abra o FiveM em janela ou tela cheia sem bordas. Em **Visuais**, escolha o monitor usado para jogar e **Com FiveM em primeiro plano**.
3. Pressione **Insert** para abrir ou ocultar o painel. Você pode trocar o atalho em **Visuais**. O ícone da bandeja permite reabrir o painel, alternar a mira e sair do aplicativo.
4. Para usar um perfil existente, escolha **Importar** e cole os comandos `cl_crosshair` ou abra um `.cfg` ou `.json`. Exporte em **Perfil 442** para preservar as formas do editor livre ou em **Comandos CS:GO / FiveM** para obter uma aproximação no formato legado.

## Importar miras do CS:GO

O 442 tem um leitor integrado de configurações de mira do CS:GO. Ele interpreta comandos `cl_crosshair` separados por ponto e vírgula, incluindo valores entre aspas. Em **Mira → Importar**, cole o código completo e clique em **Aplicar mira**. Se já tiver os comandos em um arquivo `.cfg`, use **Abrir arquivo** na mesma tela.

Exemplo pronto para copiar

```text
cl_crosshairalpha "255";cl_crosshaircolor "5";cl_crosshaircolor_b "255";cl_crosshaircolor_r "255";cl_crosshaircolor_g "255";cl_crosshairdot "0";cl_crosshairgap "-4";cl_crosshairsize "1";cl_crosshairstyle "4";cl_crosshairusealpha "1";cl_crosshairthickness "1";cl_fixedcrosshairgap "-4";cl_crosshair_outlinethickness "0";cl_crosshair_drawoutline "0"
```

## Recursos

- Editor de pontos redondos, ovais, anéis e cruzes. Ajuste dimensões, cor, opacidade, contorno, abertura, braços e rotação conforme a forma.
- Prévia ao vivo, predefinições e editor legado de comandos `cl_crosshair`.
- Exibição com o FiveM em primeiro plano, enquanto estiver aberto ou em modo manual.
- Seleção de monitor e resolução de referência para calcular o tamanho da mira. Essa configuração não muda a resolução do jogo.
- Transparência do painel, banner personalizado e diagnóstico salvo sob demanda.

## Se a mira sumir

A partir da versão 2.1.5, o 442 mantém a sobreposição acima do jogo sem roubar o foco, tolera oscilações breves na detecção do FiveM e reinicia automaticamente o detector ou a janela da mira se houver falha. Essas medidas se aplicam aos modos de janela e tela cheia sem bordas.

Em **Visuais**, confira o monitor selecionado e clique em **Recuperar mira**. Nos modos de sobreposição, o botão recria a janela da mira, oculta o painel e força a exibição por 15 segundos. Use **Sempre · modo manual** para confirmar que a mira aparece na área de trabalho. Se ela aparecer na área de trabalho e sumir ao entrar em tela cheia exclusiva, use janela ou tela cheia sem bordas para exibir a sobreposição.

Se aparecerem duas miras, use **Ocultar mira por 8 s** para identificar qual é a do 442. Se precisar relatar um problema, indique a versão do aplicativo, o modo de exibição do FiveM e o que ocorreu. **Salvar diagnóstico** gera um JSON local com estado do aplicativo e dados dos monitores. Revise o arquivo antes de compartilhá-lo.

## Organização do código

| Caminho | Conteúdo |
| --- | --- |
| `main.cjs` e `preload.cjs` | Janelas do Electron, bandeja, atalhos e comunicação com a interface |
| `src/` | Painel, renderização da mira, importação e exportação de perfis |
| `native/Monitor.cs` | Detecta quando o FiveM está aberto e em primeiro plano |
| `assets/` | Ícones e recursos gráficos do aplicativo |
| `test/` | Testes de configuração, importação e renderização |

As preferências ficam no `settings.json` da pasta de dados do 442 no Windows, normalmente em `%APPDATA%\442 fixa`. As configurações pessoais e os relatórios gerados pelo aplicativo ficam fora do repositório.

```powershell
npm test
```

## Publicar uma atualização

Para publicar uma versão nova, aumente o campo `version` em `package.json`, execute `npm install`, `npm test` e `npm run dist` no Windows. Crie uma Release estável no GitHub com a tag `v` seguida da versão e envie o instalador `442-fixa-Setup-<versão>.exe`, o arquivo `.blockmap` correspondente e `latest.yml`, todos gerados na pasta `dist/`. Publique os três arquivos juntos. O atualizador consulta essa Release automaticamente.
