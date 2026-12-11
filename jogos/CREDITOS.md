# Créditos dos mini jogos

Todos os 7 jogos usam **ilustrações vetoriais (SVG) originais**, criadas para este site. Nenhum desenho é o rosto do Dr. Crysthian nem de qualquer pessoa real, e não há fotos de pacientes.

Os **sons** são sintetizados em tempo real no navegador com a Web Audio API. Não há arquivos de áudio de terceiros, nem gravações clínicas. O sucesso é suave (sem fanfarra).

O código de cada jogo (HTML, CSS e JavaScript) é próprio, sem bibliotecas externas nem CDN. As fontes são as do sistema (Georgia / system-ui); se a página que incorporar o jogo carregar Fraunces e Inter, elas são usadas.

Nenhum material de terceiros com licença aberta foi usado, então não há atribuições obrigatórias.

Os três jogos extras (miçanga, ouvido e espinha) levam, cada um, uma cópia própria do núcleo compartilhado (`css/nucleo.css`, `js/nucleo.js`, `js/sons-base.js`). Servidos a partir de `/jogos/`, não dependem de pastas fora de `jogos/`. Todos os 7 jogos também levam o mesmo guia de instruções dentro da cena (`css/guia.css`, `js/guia.js` e `js/guia-jogo.js`): rótulos, mão animada e destaques de botões, feitos com código próprio.

## Jogo do splint nasal (`jogos/splint/`)

- **Ilustração** (rosto de perfil em estilo de atlas, corte sagital com septo de cartilagem e osso, cornetos, palato, adenoide, tuba auditiva, língua, corte da cavidade nasal, splints, ponto, tesoura, pinça, cuba): desenho vetorial (SVG) original.
- **Sons** (tesoura, rangido de borracha, "plop", cuba de inox, inspiração e "aaah", expiração, duas notas suaves de kalimba no alívio): sintetizados com a Web Audio API (`js/sons.js`), inclusive a reverberação.

## Jogo do sangramento nasal (`jogos/epistaxe/`)

- **Ilustração** (rosto, parte óssea e parte mole do nariz, corte com sangue estilizado indo à garganta e ao estômago): desenho vetorial (SVG) original.
- **Sons** (gota, toque no osso, aperto, batimento, deglutição, tosse, cuspe, enjoo, aviso, soltou, coágulo, alívio, sucesso suave): sintetizados com a Web Audio API (`js/sons.js`).

## Jogo do tubo de ventilação (`jogos/tubo-ventilacao/`)

- **Ilustração** (corte do ouvido com pavilhão, conduto, tímpano, ossículos, cóclea e tuba; vista de otoscopia; miringótomo, aspirador e tubinho): desenho vetorial (SVG) original. O menino do painel também é ilustração, não uma pessoa real.
- **Sons** (música do quarto abafada por filtro, borbulha da aspiração, "shlurp", "clic" do tubo, expiração e kalimba no alívio): sintetizados com a Web Audio API (`js/sons.js`). A voz do menino, quando presente, também é sintetizada (não é gravação).

## Jogo do laser no palato mole (`jogos/nightlase/`)

- **Ilustração** (corte sagital do paciente deitado, boca aberta, peça de mão estilizada, quarto): desenho vetorial (SVG) original. Sem logotipos da Fotona; o nome "Fotona NightLase" aparece só como texto, com a nota de marcas.
- **Sons** (ronco sintetizado acompanhando a respiração, "tic" dos pulsos, respiração calma, kalimba suave no encerramento): sintetizados com a Web Audio API (`js/sons.js`).

## Jogo da miçanga (`jogos/micanga/`)

- **Ilustração** (rosto infantil de perfil, cavidade nasal, miçanga, lanterna e gancho): desenho vetorial (SVG) original.
- **Sons** (luz acendendo, metal do gancho, raspa, encaixe, choro se empurrar para dentro, "plop" da retirada, pouso, risada, inspiração no alívio): sintetizados com a Web Audio API (`js/sons-base.js` e `js/jogo.js`).

## Jogo do ouvido (`jogos/ouvido/`)

- **Ilustração** (perfil da orelha, vista pelo otoscópio, rolha de cera, jato de lavagem e tímpano): desenho vetorial (SVG) original.
- **Sons** (mundo abafado, água da lavagem, borbulha, estalo, "schlop" da rolha, brilho e audição nítida no alívio): sintetizados com a Web Audio API (`js/sons-base.js` e `js/jogo.js`).

## Jogo da espinha de peixe (`jogos/espinha/`)

- **Ilustração** (boca aberta, língua, amígdalas, abaixador, lanterna, pinça e espinha): desenho vetorial (SVG) original.
- **Sons** (luz, "aaa", metal da pinça, "tic" e "plop" da retirada, pouso, deglutição, "ufa" no alívio): sintetizados com a Web Audio API (`js/sons-base.js` e `js/jogo.js`).
