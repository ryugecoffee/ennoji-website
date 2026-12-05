const test = require('node:test');
const assert = require('node:assert');
const { classifyInquiry } = require('../lib/salesFilter');

// 拒否すべき明らかな営業・勧誘
const SPAM = [
  ['ja SEO', { name: '株式会社ウェブ集客ラボ 山田', message: '突然のご連絡失礼いたします。株式会社ウェブ集客ラボの山田と申します。貴寺のホームページを拝見し、SEO対策によって検索順位を上位表示させるご提案をさせていただきたくご連絡いたしました。初期費用0円・成果報酬型です。ご興味がございましたら、15分ほどオンラインでお打ち合わせのお時間をいただけますと幸いです。' }],
  ['ja MEO', { name: '佐藤', message: 'ご担当者様　Googleマップの上位表示（MEO対策）で参拝者を増加させませんか？無料診断実施中です。今後ご案内が不要な場合はお手数ですが「不要」とご返信ください。' }],
  ['ja 広告', { name: '鈴木', message: '弊社は地域情報誌を発行しております。この度、寺院特集ページへの広告掲載のご案内をさせていただきたく存じます。掲載料は月額30,000円からとなっております。資料をお送りいたしますのでご検討ください。https://example.com/ad' }],
  ['ja 営業代行', { name: '合同会社セールスパートナー', message: 'お問い合わせフォームより失礼いたします。弊社では営業代行・テレアポ代行サービスを提供しております。新規顧客獲得にお役に立てると考えております。配信停止をご希望の場合はこちら https://example.com/stop' }],
  ['ja HP制作', { name: '田中', message: '突然のご連絡失礼いたします。御社のホームページリニューアルのご提案です。SNS運用代行もセットで集客力アップ。月額9,800円〜。ぜひ一度ご検討いただけますと幸いです。' }],
  ['ja 補助金', { name: '株式会社ファイナンスサポート', message: 'ご担当者様　補助金・助成金の申請サポートのご案内です。弊社が完全成果報酬で申請を代行いたします。資金調達でお困りでしたらぜひ一度ご相談ください。' }],
  ['ja spaced', { name: '高橋', message: '貴社の S E O 対 策 をお手伝いします。集 客 でお困りではありませんか。無料でご提案いたします。' }],
  ['en SEO', { name: 'John Smith', message: "Hi, I hope this email finds you well. I'm reaching out because I noticed your website is not on the first page of Google. We offer search engine optimization services that can boost your traffic and get you more customers. Would you be interested in a free audit? Reply STOP to unsubscribe." }],
  ['en ads', { name: 'Digital Growth LLC', message: 'Dear business owner, we provide sponsored post and advertising placement packages to increase your revenue. Our company has helped 500+ businesses. Can we schedule a quick call this week? https://example.com' }],
  ['en web', { name: 'Mark', message: 'Hello, we specialize in website redesign services and social media marketing. Let me know if you would like a free quote. No obligation.' }],
  ['zh SEO', { name: '李明', message: '您好，我们公司专业提供搜索引擎优化和关键词排名服务，可以帮助贵公司提升客流，增加客户。如果您有兴趣，可以免费咨询。' }],
  ['zh 广告', { name: '王先生', message: '您好！我们为您提供广告投放与代运营服务，助力获客引流。如不需要请回复退订。' }],
  ['ja 寺院向け', { name: '寺院集客支援センター', message: '突然のご連絡失礼いたします。寺院様向けにSEO対策・MEO対策で参拝者を増加させ、永代供養墓の集客を支援しております。初期費用0円です。ご興味がございましたらご連絡ください。' }],
  ['ja 寺院向け広告', { name: '株式会社お寺メディア', message: '貴寺のご担当者様　お寺専門のポータルサイトへの有料掲載のご案内です。樹木葬・納骨堂の新規顧客獲得に効果的です。今後のご案内が不要な場合はお知らせください。' }],
  ['en temples', { name: 'Temple Growth Co., Ltd.', message: 'Hello, we offer local SEO and Google Ads for temples to get more visitors to your cemetery and memorial services. Would you be interested in a free demo?' }],
  ['zh 寺院', { name: '赵', message: '您好，我们公司为寺院提供搜索引擎优化和广告投放服务，帮助增加客户和参拜人数。如果您感兴趣，可以免费咨询。' }],
  ['zh-TW', { name: '陳', message: '您好，我們公司提供搜尋引擎優化與網站設計服務，為您提供免費諮詢，如果您有興趣請與我們聯繫。' }],
];

// 誤って拒否してはいけない正当なお問い合わせ
const LEGIT = [
  ['墓地', { type: 'cemetery', name: '山本 花子', message: '樹木葬の区画について見学を希望します。12月中の土日でご都合のよい日はありますか。費用についても教えてください。' }],
  ['葬儀', { type: 'funeral', name: '小林', message: '先日父が亡くなりました。葬儀と四十九日の法要をお願いできますでしょうか。参列は15名ほどです。' }],
  ['法事', { type: 'funeral', name: '中村', message: '母の三回忌の法要を来年3月に予定しております。お寺でお願いしたいのですが、空いている日程を教えてください。' }],
  ['塔婆', { type: 'touba', name: '加藤', kaimyo: '釋妙香信女', seshu: '加藤一郎', message: 'お盆の塔婆を2本お願いします。郵送で受け取りたいです。' }],
  ['拝観', { type: 'other', name: 'Tanaka', message: '来週、団体（20名）で拝観に伺いたいのですが、予約は必要でしょうか。御朱印もいただけますか。' }],
  ['取材', { type: 'other', name: '株式会社鎌倉出版 編集部 伊藤', message: '突然のご連絡失礼いたします。弊社は鎌倉の寺社を紹介する書籍を制作しております。閻魔像について取材と撮影のお願いをさせていただきたく、ご検討いただけますと幸いです。掲載料などの費用は一切かかりません。' }],
  ['文化財', { type: 'other', name: '大学 研究室 松本', message: '重要文化財の閻魔大王坐像について研究しております。調査のため見学させていただくことは可能でしょうか。' }],
  ['既存取引先', { type: 'other', name: '株式会社鎌倉石材 渡辺', message: 'いつもお世話になっております。鎌倉石材の渡辺です。先日ご依頼いただいた墓石工事の日程についてご相談させてください。請求書は工事完了後にお送りします。' }],
  ['既存取引先2', { type: 'other', name: '有限会社山ノ内印刷', message: 'いつもお世話になっております。ご発注いただいたパンフレットの納品日についてご連絡いたしました。来週火曜に納品予定です。' }],
  ['広告という語だけ', { type: 'other', name: '近所の者', message: 'お寺の前に掲示されている広告のポスターが風で破れていました。お知らせまで。' }],
  ['ホームページの指摘', { type: 'other', name: '吉田', message: 'ホームページの拝観時間の表記が冬と夏で違うようですが、どちらが正しいですか。' }],
  ['墓じまい', { type: 'cemetery', name: '森', message: '実家の墓じまいを検討しており、改葬して永代供養をお願いできるか相談したいです。' }],
  ['en visit', { type: 'other', name: 'Emily', message: 'Hello, I would like to visit the temple next week with my family. Is there an admission fee? Can we see the Enma statue?' }],
  ['en funeral', { type: 'funeral', name: 'David', message: 'My father passed away last month. We would like to hold a memorial service at the temple. Could you tell us the procedure?' }],
  ['en press', { type: 'other', name: 'Sarah, Travel Magazine', message: 'Our company publishes a travel magazine. We would like to request an interview and photograph permission for an article about the Enma statue. Would you be interested? There is no fee.' }],
  ['zh 参观', { type: 'other', name: '张', message: '您好，我想下周去参拜，请问可以拿御朱印吗？需要门票吗？' }],
  ['zh 墓地', { type: 'cemetery', name: '刘', message: '您好，我想咨询墓地的价格，以及是否可以安放骨灰。' }],
  ['曖昧: 会社名のみ', { type: 'other', name: '株式会社ABC', message: 'お世話になります。一度お電話でお話しできればと思います。' }],
  ['曖昧: 分野語のみ', { type: 'other', name: '個人', message: 'ホームページ制作の勉強をしている学生です。サイトのデザインがとても素敵でした。' }],
];

for (const [label, input] of SPAM) {
  test(`拒否: ${label}`, () => {
    const r = classifyInquiry(input);
    assert.strictEqual(r.block, true, `blocked expected: ${JSON.stringify(r)}`);
    assert.ok(r.categories.length >= 1);
  });
}

for (const [label, input] of LEGIT) {
  test(`許可: ${label}`, () => {
    const r = classifyInquiry(input);
    assert.strictEqual(r.block, false, `allowed expected: ${JSON.stringify(r)}`);
  });
}

test('単一の語だけでは拒否しない', () => {
  for (const message of ['SEO', '集客', '広告掲載', '弊社', 'ご提案させていただきたく', 'unsubscribe']) {
    assert.strictEqual(classifyInquiry({ message }).block, false, message);
  }
});
