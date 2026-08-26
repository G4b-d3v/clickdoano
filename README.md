# Click do Ano

O Click do Ano reúne duas experiências independentes: um placar público anual com arquivo mensal permanente e o Click Lab, um jogo incremental individual salvo no navegador.

O projeto utiliza React, TypeScript, Vite e Firebase. A versão pública está disponível em [clickdoano.web.app](https://clickdoano.web.app/).

## Páginas

- `/`: apresentação do projeto e acesso às experiências.
- `/jogar/`: placar compartilhado, contagem regressiva, meta horária e histórico agregado.
- `/click-lab/`: jogo local com módulos, pesquisa, contratos, conquistas e renascimento.
- `/como-jogar/`: regras e explicação das mecânicas.
- `/novidades/`: registro editorial das versões publicadas.
- `/sobre/`: apresentação, financiamento e contato.
- `/privacidade/` e `/termos/`: documentos institucionais.

## Funcionamento

### Placar público

O botão responde imediatamente e envia os cliques aceitos ao Firestore em lotes de até 250 a cada cinco segundos. A autenticação é anônima e o placar exibe somente dados agregados. A contagem visível recomeça a cada ano; documentos anuais separados preservam os totais mensais, diários e horários sem concentrar todo o arquivo em um único registro.

O limite local é adaptativo: sequências compatíveis com automação podem receber temporariamente um teto muito menor e um intervalo adicional entre cliques aceitos. A classificação usa apenas amostras mantidas na memória da página. Ela reduz abuso casual, mas não substitui validação autoritativa em um backend dedicado.

O Click Lab usa um save assíncrono de versão 6 no IndexedDB, cifrado com AES-GCM e uma `CryptoKey` não exportável vinculada ao navegador. Backups `.cdasave` usam senha obrigatória, PBKDF2-SHA256 e AES-GCM; a senha não é persistida nem possui recuperação.

### Click Lab

O progresso é versionado no `localStorage` e pode ser exportado ou importado. A primeira rodada é verificada por simulação para permanecer entre uma e duas horas em uma estratégia ativa e eficiente.

O ciclo inclui:

- 12 módulos com funções e valores de produção explícitos, incluindo quatro famílias pós-renascimento;
- marcos de nível em 10, 25, 50 e 100;
- precisão manual e Sobrecarga temporária;
- especialização em coleta ou automação;
- 12 pesquisas de rodada e permanentes;
- 15 contratos renovados a cada 12 horas;
- 50 conquistas e seis marcos de orientação;
- renascimento após 5 bilhões de cargas produzidas na rodada.

O briefing completo da identidade visual está em `docs/BRIEF-LOGOMARCA.md`.

## Desenvolvimento

Requisitos: Node.js 18 ou superior e Firebase CLI para emulação ou publicação.

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

Comandos de verificação:

```powershell
npm test
npm run build
```

## Variáveis de ambiente

Variáveis `VITE_*` são incorporadas ao código enviado ao navegador. Elas podem conter apenas configurações públicas; nunca use esse prefixo para tokens, chaves privadas, segredos de webhook ou credenciais administrativas.

```text
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
VITE_FIREBASE_MEASUREMENT_ID=
VITE_APP_CHECK_SITE_KEY=
VITE_SUPPORT_URL=
VITE_SUPPORT_EMAIL=cosmonexosoficial@gmail.com
VITE_ENABLE_ADS=false
VITE_ADSENSE_CLIENT=
VITE_ADSENSE_HOME_SLOT=
VITE_ADSENSE_GUIDE_SLOT=
VITE_ADSENSE_UPDATES_SLOT=
VITE_ADSENSE_GAME_FOOTER_SLOT=
```

`VITE_SUPPORT_URL` recebe somente o endereço público da página de apoio do Mercado Pago. O projeto mantém `VITE_LIVEPIX_URL` como compatibilidade com versões anteriores.

## Firebase

1. Ative o provedor anônimo em **Authentication → Sign-in method**.
2. Crie o Cloud Firestore em modo de produção.
3. Cadastre a aplicação web no App Check com reCAPTCHA v3 e informe `VITE_APP_CHECK_SITE_KEY`.
4. Monitore requisições antes de exigir o App Check no Firestore.
5. Copie `.firebaserc.example` para `.firebaserc` e informe o identificador do projeto.
6. Publique regras e Hosting com `npm run deploy`.

O plano Spark atende ao lançamento, mas a proteção gratuita não torna o navegador uma fonte autoritativa. Se o tráfego ou o abuso crescerem, a escrita do placar deverá migrar para um backend com validação própria.

## Apoio e AdSense

O apoio abre uma página externa do Mercado Pago. O site não recebe dados bancários nem confirma pagamentos. Uma confirmação real exigiria webhook oficial e backend privado.

Os anúncios permanecem desativados enquanto `VITE_ENABLE_ADS=false`. Depois da aprovação do site no AdSense:

1. confirme `VITE_ADSENSE_CLIENT=ca-pub-...`;
2. preencha os quatro identificadores de unidades manuais;
3. mantenha Auto Ads desativado na área de jogo;
4. confirme a linha oficial em `public/ads.txt`;
5. configure a mensagem de consentimento do Google para as regiões aplicáveis;
6. altere `VITE_ENABLE_ADS=true`, execute os testes, gere o build e publique.

As unidades previstas ficam em Início, Como Jogar, Novidades e no rodapé da página do placar. Nenhum anúncio é posicionado entre números e controles do jogo.

## Administração

O utilitário `scripts/admin.mjs` usa uma conta de serviço mantida fora do repositório.

```powershell
$env:GOOGLE_APPLICATION_CREDENTIALS = "C:\caminho-seguro\clickdoano.service-account.json"
npm run announce -- --title "Novo marco" --message "A meta da hora começou." --minutes 120
npm run announce -- --off
npm run publish:update -- --title "Título" --summary "Resumo" --body "Texto completo" --id identificador
```

Nunca envie o JSON da conta de serviço ao GitHub.

## Privacidade e revisão jurídica

A Política de Privacidade e os Termos de Uso descrevem o funcionamento técnico atual e foram redigidos a partir da arquitetura do projeto e da documentação dos fornecedores. Eles não substituem revisão jurídica profissional caso o projeto passe a operar comercialmente em maior escala.
