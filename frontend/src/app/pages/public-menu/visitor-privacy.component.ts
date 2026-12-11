import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

@Component({
  selector: 'app-visitor-privacy',
  imports: [RouterLink],
  template: `
    <main>
      <a [routerLink]="['/m', slug]">← Voltar ao cardápio</a>
      <h1>Privacidade no cardápio</h1>
      <p>Este aviso explica como os dados são usados quando você visita um cardápio hospedado no PingoChef.</p>

      <h2>Quem trata os dados</h2>
      <p>O estabelecimento responde pelas informações do cardápio e pelos pedidos que recebe. O PingoChef opera a plataforma e mantém seus recursos de funcionamento e proteção. Você encontra o nome e os canais do estabelecimento no próprio cardápio.</p>

      <h2>O que usamos e para quê</h2>
      <ul>
        <li><strong>Funcionamento e segurança.</strong> O navegador pode guardar o carrinho, a preferência de privacidade, a última aparência carregada e as curtidas feitas neste dispositivo. Identificadores e informações de conexão ajudam a impedir curtidas repetidas e uso abusivo do serviço.</li>
        <li><strong>Estatísticas opcionais.</strong> Se você aceitar, medimos visitas, origens por canal, entradas por QR Code, interações com categorias e produtos, exibições e aceites de sugestões no carrinho, cliques no botão de pedido e o desempenho da página. As estatísticas não incluem o conteúdo do pedido. A contagem usa um identificador temporário da aba, separado por estabelecimento. Você pode revogar sua autorização em Privacidade e cookies.</li>
        <li><strong>Pedidos e links externos.</strong> Quando você decide abrir o WhatsApp ou outro destino configurado pelo estabelecimento, o serviço de destino passa a tratar as informações que você enviar. Um clique no botão de pedido não envia a mensagem sozinho.</li>
      </ul>

      <h2>Armazenamento e prazos</h2>
      <p>A escolha de privacidade fica em um cookie por até 180 dias. O cookie de deduplicação de curtidas é criado quando necessário e tem validade de até 365 dias. Carrinho e marcações de curtidas usam armazenamento do navegador. A dica visual e o identificador opcional de estatísticas usam armazenamento de sessão.</p>
      <p>O sistema de Analytics tem prazos padrão de 90 dias para eventos e 3.650 dias para relatórios agregados. A execução das rotinas de limpeza e os prazos efetivos da hospedagem e dos registros operacionais precisam ser confirmados antes da publicação definitiva deste aviso.</p>

      <h2>Fornecedores e transferências</h2>
      <p>A Vercel hospeda a aplicação e o Supabase fornece o banco de dados. O armazenamento ou processamento pode ocorrer fora do Brasil. Regiões efetivas, fornecedores adicionais e garantias contratuais precisam de confirmação.</p>

      <h2>Bases legais e seus direitos</h2>
      <p>A coleta opcional depende da sua autorização. A classificação das bases legais para as operações essenciais e os papéis formais do estabelecimento e do PingoChef estão pendentes de validação jurídica.</p>
      <p>Você pode pedir informações sobre o tratamento e, conforme aplicável, solicitar acesso, correção, eliminação ou outros direitos previstos na LGPD. Para falar sobre dados de um pedido, procure o estabelecimento. Para dúvidas sobre a plataforma, escreva para <a href="mailto:pingochefcardapio@gmail.com">pingochefcardapio&#64;gmail.com</a>.</p>
    </main>
  `,
  styles: `
    :host { display:block; min-height:100dvh; background:#faf5f0; color:#30212d; }
    main { width:min(calc(100% - 2rem), 44rem); margin-inline:auto; padding:2rem 0 3rem; font:400 1rem/1.65 Inter,system-ui,sans-serif; }
    h1,h2 { font-family:Outfit,system-ui,sans-serif; line-height:1.2; }
    h1 { font-size:clamp(1.85rem,5vw,2.7rem); }
    h2 { margin-top:1.75rem; font-size:1.35rem; }
    ul { padding-inline-start:1.4rem; }
    li + li { margin-top:.7rem; }
    a { color:#7b273b; text-underline-offset:.18em; overflow-wrap:anywhere; }
    a:focus-visible { outline:2px solid #7b273b; outline-offset:4px; }
  `,
})
export class VisitorPrivacyComponent {
  protected readonly slug = inject(ActivatedRoute).snapshot.paramMap.get('slug');
}
