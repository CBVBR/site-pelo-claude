# Site pelo Claude

Site do Dr. Crysthian de Brida, otorrinolaringologista em Tangará da Serra (MT), feito com o Claude.

## O que tem aqui

- `index.html`: a página do site
- `articles.json`: os artigos do blog (título, texto e foto de cada um)
- `img/`: fotos do consultório, do médico e dos artigos (`img/art/`)
- `img/marca/`: o logo (símbolo em cor e em branco, e a versão horizontal)
- `img/fotos/`: fotos do centro cirúrgico, do laser Fotona e dos cursos
- `jogos/`: os 8 jogos educativos para pacientes (epistaxe, espinha, lavagem nasal, miçanga, NightLase, ouvido, splint e tubo de ventilação). Abra `jogos/index.html` para ver todos.
- `atlas/`: atlas interativo (amígdalas, adenoide, cornetos, desvio de septo e ronco), trazido do site antigo com as cores da marca. Abre em janela pela seção "Atlas interativo" da página inicial; `atlas/index.html` também funciona sozinho. Em `site-completo.html` ele vai dentro do bloco `jogosInline`, na chave `atlas`.

## Como ver o site no seu computador

Baixe o repositório (botão verde **Code** > **Download ZIP**), descompacte a pasta e abra o site com um servidor local, porque o navegador não carrega o `articles.json` quando o arquivo é aberto direto com dois cliques.

Este repositório é privado: só você e quem você convidar conseguem ver.

## Versão completa num arquivo só

`site-completo.html` é o mesmo site com as fotos e os artigos embutidos num único arquivo. Ele abre direto, com dois cliques, sem precisar de mais nada. Use este arquivo quando precisar mandar o site inteiro para alguém ou para outra IA.
