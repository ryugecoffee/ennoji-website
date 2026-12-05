// お問い合わせ内容の営業・勧誘判定（ルールベース／外部API不使用・追加費用なし）
//
// 方針:
//   - 単語1つでは拒否しない。「売り込み対象の分野」＋「営業文面の特徴」など
//     複数の特徴が重なった場合のみ拒否する。
//   - 墓地・葬儀・法事・塔婆・拝観・取材・文化財・既存取引先の業務連絡など、
//     寺院への正当なお問い合わせに現れる語があれば減点し、誤拒否を防ぐ。
//   - 判定が曖昧な場合（しきい値未満）は送信を許可する。
//   - 日本語・英語・中国語（簡体字・繁体字）に対応。

// 売り込み対象の分野（カテゴリ単位で1回だけ加点）
const SALES_CATEGORIES = {
  seo: {
    weight: 3,
    patterns: [
      /seo(対策|施策|コンサル|サービス|業者|会社)?/, /meo(対策|施策)?/, /検索(順位|結果の?上位)/, /上位表示/,
      /googleマップ.{0,6}(上位|順位|集客|対策)/, /口コミ.{0,4}(対策|増加|獲得)/, /被リンク/,
      /search engine optimi[sz]ation/, /(search|google) rank(ing)?s?/, /first page of google/, /backlinks?/,
      /organic traffic/, /local seo/,
      /搜索(引擎)?(优化|排名)/, /搜尋(引擎)?(優化|排名)/, /关键词排名/, /關鍵字排名/,
    ],
  },
  advertising: {
    weight: 3,
    patterns: [
      /広告(掲載|枠|出稿|運用|代理|プラン|媒体|配信)/, /(リスティング|ディスプレイ|sns|web|ネット)広告/,
      /掲載(料|費用|料金|プラン)/, /(有料|特別)掲載/, /タイアップ(広告|記事)/, /記事広告/, /pr記事/,
      /advertis(ing|ement) (opportunit|space|package|placement|campaign)/, /sponsored (post|content|article)/,
      /ad (placement|space|campaign)s?/, /(google|facebook|meta) ads/, /pay[- ]per[- ]click|ppc/,
      /广告(投放|位|合作|服务)/, /廣告(投放|版位|合作|服務)/, /推广(服务|方案)/, /推廣(服務|方案)/,
    ],
  },
  attraction: {
    weight: 3,
    patterns: [
      /集客/, /売上(アップ|向上|拡大|増)/, /新規(顧客|客)(獲得|開拓)/, /問い?合わ?せ(数|件数)(を|が)?(増|アップ|倍)/,
      /リード(獲得|創出)/, /反響(アップ|増)/, /来客数.{0,4}(増|アップ)/, /(参拝|来訪)者.{0,4}(増加|アップ)させ/,
      /lead generation/, /generate (more )?(leads|customers|sales)/, /(increase|boost|grow) (your )?(sales|revenue|traffic|customers)/,
      /more (customers|clients|leads)/,
      /获客/, /獲客/, /引流/, /提升(销量|業績|业绩|客流)/, /增加(客户|客戶|流量|销量)/,
    ],
  },
  salesOutsourcing: {
    weight: 3,
    patterns: [
      /営業代行/, /テレアポ(代行)?/, /インサイドセールス/, /(営業|業務)(支援|アウトソーシング)/, /アポイント(獲得|代行)/,
      /フォーム営業/, /問い?合わ?せフォーム.{0,8}(営業|送信代行|一斉送信)/, /dm(送信)?代行/,
      /appointment setting/, /sales outsourcing/, /outsourc(e|ing) (your )?(sales|marketing)/, /cold (calling|email)/,
      /销售外包/, /銷售外包/, /代运营/, /代運營/,
    ],
  },
  webProduction: {
    weight: 2,
    patterns: [
      /(ホームページ|hp|ウェブサイト|webサイト|サイト)(制作|作成|リニューアル|改善|運用代行|保守)/,
      /lp制作/, /(sns|インスタ(グラム)?|instagram|tiktok|youtube)(運用|代行|集客|フォロワー)/, /フォロワー(増|獲得|購入)/,
      /インフルエンサー(施策|マーケティング|起用|pr)/, /動画制作/, /(ai|チャットボット|dx)(導入|ツール|活用支援)/,
      /web(site)? (design|development|redesign) (services?|agency|company)/, /redesign (of )?your website/,
      /social media (management|marketing)/, /(gain|get|buy) (more )?followers/, /influencer marketing/,
      /网站(建设|制作|设计)/, /網站(建設|製作|設計)/, /社交媒体(运营|营销)/, /社群(經營|行銷)/,
    ],
  },
  finance: {
    weight: 2,
    patterns: [
      /補助金/, /助成金/, /ファクタリング/, /資金調達/, /融資(のご案内|サポート)/, /(節税|投資)(対策|商品|案件|のご提案)/,
      /(電気|電力|ガス)料金.{0,6}(削減|見直し|安く)/, /コスト削減/, /経費削減/, /人材(紹介|派遣|採用支援)/, /求人広告/,
      /(business )?loans? (offer|approval)/, /funding (offer|solution)/, /crypto(currency)?|bitcoin|forex/,
      /reduce your (costs?|bills?)/, /recruit(ing|ment) services?/,
      /补助金申请/, /補助金申請/, /融资|融資方案/, /贷款/, /貸款/, /降低成本/,
    ],
  },
  productPitch: {
    weight: 2,
    patterns: [
      /(新)?(商品|サービス|製品|ツール|システム|ソリューション|プラン)の(ご紹介|ご案内|ご提案)/,
      /(無料|特別)(トライアル|お試し|診断|相談会|プレゼント)/, /導入(事例|実績|企業)/, /初期費用\s*(0|ゼロ|無料)/, /月額\s*\d/,
      /成果報酬/, /資料(請求|をお送り|送付|ダウンロード)/, /(オンライン)?商談/, /期間限定/, /キャンペーン(中|価格)/,
      /our (product|service|solution|platform|software)s?/, /free (trial|demo|consultation|audit|quote)/,
      /(special|limited[- ]time) (offer|discount|price)/, /(introduce|present) (our|my) (company|services?)/,
      /我们的(产品|服务)/, /我們的(產品|服務)/, /免费(试用|咨询|体验)/, /免費(試用|諮詢|體驗)/, /优惠活动|優惠活動/,
    ],
  },
};

// 営業文面に特徴的な書き方（個別に加点）
const SALES_FRAMING = [
  /突然の(ご連絡|ご案内|メール|お問い?合わ?せ)/, /(ご|お)?担当者様/, /貴社/, /御社/, /弊社/, /(ご|お)提案(させて|をさせて|したく|いたしたく|の機会)/,
  /ご案内(させて|したく|いたしたく)/, /お役に立て(る|れば)/, /お打ち?合わ?せ(の|を)?(お時間|機会)/, /(15|20|30)分(ほど|程度)/,
  /ご興味(がございましたら|があれば|をお持ち)/, /ご検討(いただけ|くださ|の程)/, /ぜひ一度/, /(無料|0円)で/,
  /(私|わたくし)は.{0,20}(株式会社|合同会社|有限会社)/,
  /(寺院|お寺|寺社|神社仏閣|宗教法人)(様)?(向け|専門|特化)/, /(寺院|お寺|寺社)(様)?の(集客|経営|運営)(支援|改善)/,
  /for (temples|shrines|religious (organi[sz]ations|institutions))/,
  /面向寺(院|庙|廟)/, /寺(院|庙|廟)(专用|專用)/,
  /i('m| am) reaching out/, /hope this (email|message) finds you/, /our company/, /we (offer|provide|specialize|help businesses)/,
  /(would|are) you (be )?interested/, /(schedule|book|hop on) a (quick )?(call|meeting|demo)/, /(dear|attention) (sir|madam|business owner|owner|marketing)/,
  /(website|business) owner/, /let me know if you('d| would) like/, /no obligation/,
  /我们公司|我們公司/, /贵公司|貴公司|贵司/, /为您提供|為您提供/, /合作机会|合作機會/, /如果您(有兴趣|感兴趣|有興趣)/,
];

// 一斉配信・機械送信の特徴（強い加点）
const MASS_MAIL = [
  /配信(停止|不要|解除)/, /今後.{0,15}(ご案内|ご連絡|メール).{0,10}(不要|ご不要|希望されない|停止)/, /送信(停止|不要)/,
  /unsubscribe/, /opt[- ]out/, /remove (me|you) from (our|the) (list|mailing)/, /reply (with )?["'“]?(stop|remove|no)/,
  /退订|退訂/, /取消订阅|取消訂閱/,
];

// 寺院への正当なお問い合わせに現れる語（減点）
const LEGIT_TERMS = [
  /墓地/, /お?墓(参り|所|石|じまい)?/, /霊園/, /区画/, /樹木葬/, /永代(供養|使用)/, /納骨/, /遺骨/, /骨壺/, /改葬/,
  /葬儀/, /葬式/, /通夜/, /告別式/, /家族葬/, /法事/, /法要/, /回忌/, /四十九日/, /一周忌/, /三回忌/, /初盆|新盆|お盆|お彼岸|施餓鬼/,
  /塔婆/, /卒塔婆/, /戒名/, /施主/, /位牌/, /供養/, /読経/, /お布施/, /檀家/, /檀信徒/, /菩提寺/, /故人/, /亡くな/,
  /拝観/, /参拝/, /御朱印/, /閻魔/, /十王/, /御本尊/, /仏像/, /文化財/, /重要文化財/, /取材/, /撮影(許可|の可否|させて)/,
  /見学(希望|したい|させて)/, /坐禅|座禅/, /写経/,
  /請求書/, /納品/, /検収/, /工事(の)?日程/, /ご発注/, /(前回|先日)の(お打ち合わせ|ご依頼|件)/, /いつもお世話になっております/,
  /cemetery/, /grave/, /burial/, /funeral/, /memorial (service|tablet)/, /ashes/, /\burns?\b/, /stupa|sotoba|\btoba\b/, /posthumous/,
  /visit(ing)? (the )?temple/, /temple visit/, /admission/, /goshuin/, /enma/, /statue/, /cultural (property|asset|heritage)/,
  /interview/, /photo(graph)? permission|filming permission|film(ing)? at/, /my (father|mother|grandfather|grandmother|parent)/, /passed away/,
  /墓地|墓園|坟墓|墳墓/, /葬礼|葬禮/, /法事/, /祭拜|参拜|參拜/, /供养|供養/, /骨灰/, /御朱印|朱印/, /阎魔|閻魔/, /文物|文化财|文化財/, /采访|採訪/,
  /去世|过世|過世/,
];

const COMPANY_NAME = /(株式会社|\(株\)|㈱|合同会社|有限会社|inc\.?$|llc|ltd\.?|co\.,? ?ltd|corporation|有限公司|股份)/;
const URL_RE = /(https?:\/\/|www\.)[^\s]+/g;

const BLOCK_THRESHOLD = 8;

function normalize(s) {
  return String(s || '').normalize('NFKC').toLowerCase();
}

function anyMatch(patterns, a, b) {
  return patterns.some((re) => re.test(a) || re.test(b));
}

function countMatches(patterns, a, b) {
  return patterns.reduce((n, re) => n + (re.test(a) || re.test(b) ? 1 : 0), 0);
}

/**
 * お問い合わせ内容を判定する。
 * @param {{message?:string,name?:string,email?:string,kaimyo?:string,seshu?:string,type?:string}} input
 * @returns {{block:boolean, score:number, categories:string[], signals:object}}
 */
function classifyInquiry(input) {
  const msg = normalize(input && input.message);
  // 空白・改行を除いた版（「S E O」「集 客」等の分かち書き対策・日本語/中国語用）
  const msgCompact = msg.replace(/[\s　・･.\-_*]/g, '');
  const name = normalize(input && input.name);
  const extra = normalize([input && input.kaimyo, input && input.seshu].filter(Boolean).join(' '));

  const categories = Object.keys(SALES_CATEGORIES).filter((k) =>
    anyMatch(SALES_CATEGORIES[k].patterns, msg, msgCompact)
  );
  const categoryScore = categories.reduce((n, k) => n + SALES_CATEGORIES[k].weight, 0);
  const framing = countMatches(SALES_FRAMING, msg, msgCompact);
  const massMail = countMatches(MASS_MAIL, msg, msgCompact);
  const legit = countMatches(LEGIT_TERMS, msg + ' ' + extra, msgCompact);
  const urls = (msg.match(URL_RE) || []).length;
  const companyName = COMPANY_NAME.test(name) ? 1 : 0;

  // 売り込み分野が2つ以上重なる文面は、寺院向け営業（「参拝者を増やす」等）で
  // 寺院関連の語を含むことが多いため、寺院関連語による減点を弱める
  const strongSales = categories.length >= 2 && (massMail >= 1 || framing >= 2);
  const legitWeight = strongSales ? 1 : 2.5;

  const score =
    categoryScore +
    Math.min(framing, 5) * 1.5 +
    Math.min(massMail, 2) * 4 +
    Math.min(urls, 3) * 1 +
    companyName * 1 -
    Math.min(legit, 4) * legitWeight;

  // 複数の特徴の組み合わせを必須にする:
  //   売り込み分野が1つ以上 かつ（営業文面の特徴 または 一斉配信の特徴）がある
  const combined = categories.length >= 1 && (framing >= 1 || massMail >= 1);
  // 寺院関連の語が多い場合は、売り込みが明白（分野2つ以上＋営業文面/一斉配信）でない限り許可
  const legitShield = legit >= 2 && !strongSales;

  const block = combined && !legitShield && score >= BLOCK_THRESHOLD;

  return {
    block,
    score,
    categories: block ? categories : [],
    signals: { categories, framing, massMail, legit, urls, companyName },
  };
}

module.exports = { classifyInquiry, BLOCK_THRESHOLD };
