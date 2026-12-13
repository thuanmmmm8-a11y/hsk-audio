export interface StorySentence {
  hanzi: string;
  pinyin: string;
  meaning: string;
}

export interface StoryChapter {
  id: string;
  title: string;
  sentences: StorySentence[];
}

export interface StoryVocabNote {
  hanzi: string;
  pinyin: string;
  meaning: string;
}

export interface GradedStory {
  id: string;
  hskLevel: number;
  topic: string;
  hanziTitle: string;
  pinyinTitle: string;
  viTitle: string;
  summary: string;
  readMinutes: number;
  chapters: StoryChapter[];
  vocabNotes: StoryVocabNote[];
}

export const GRADED_STORIES: GradedStory[] = [
  {
    id: 'story_milktea_shop',
    hskLevel: 1,
    topic: 'Đời sống',
    hanziTitle: '街角的奶茶店',
    pinyinTitle: 'Jiējiǎo de nǎichá diàn',
    viTitle: 'Quán Trà Sữa Đầu Phố',
    summary: 'Câu chuyện nhẹ nhàng về Tiểu Minh học gọi trà sữa, chọn độ ngọt và làm quen người bạn mới.',
    readMinutes: 4,
    chapters: [
      {
        id: 'ch1',
        title: 'Chương 1: Buổi chiều ở góc phố',
        sentences: [
          {
            hanzi: '今天下午天气很热，小明想去买一杯奶茶。',
            pinyin: 'Jīntiān xiàwǔ tiānqì hěn rè, Xiǎomíng xiǎng qù mǎi yì bēi nǎichá.',
            meaning: 'Chiều nay trời rất nóng, Tiểu Minh muốn đi mua một ly trà sữa.',
          },
          {
            hanzi: '学校旁边有一家很小的奶茶店。',
            pinyin: 'Xuéxiào pángbiān yǒu yì jiā hěn xiǎo de nǎichá diàn.',
            meaning: 'Bên cạnh trường học có một quán trà sữa nhỏ.',
          },
          {
            hanzi: '店员笑着问：“你好！请问你要喝什么？”',
            pinyin: 'Diànyuán xiàozhe wèn: “Nǐ hǎo! Qǐngwèn nǐ yào hē shénme?”',
            meaning: 'Nhân viên mỉm cười hỏi: “Xin chào! Xin hỏi bạn muốn uống gì ạ?”',
          },
        ],
      },
      {
        id: 'ch2',
        title: 'Chương 2: Gọi món và kết bạn',
        sentences: [
          {
            hanzi: '小明说：“我要一杯冰奶茶，少糖，谢谢！”',
            pinyin: 'Xiǎomíng shuō: “Wǒ yào yì bēi bīng nǎichá, shǎo táng, xièxie!”',
            meaning: 'Tiểu Minh nói: “Cho tôi một ly trà sữa đá, ít đường, cảm ơn!”',
          },
          {
            hanzi: '旁边的同学也点了一杯绿茶，她说她叫小丽。',
            pinyin: 'Pángbiān de tóngxué yě diǎnle yì bēi lǜchá, tā shuō tā jiào Xiǎolì.',
            meaning: 'Bạn học bên cạnh cũng gọi một ly trà xanh, bạn ấy nói mình tên là Tiểu Lệ.',
          },
          {
            hanzi: '两个人一起喝茶聊天，觉得非常开心。',
            pinyin: 'Liǎng gè rén yìqǐ hē chá liáotiān, juéde fēicháng kāixīn.',
            meaning: 'Hai người cùng nhau uống trà trò chuyện, cảm thấy vô cùng vui vẻ.',
          },
        ],
      },
    ],
    vocabNotes: [
      { hanzi: '奶茶', pinyin: 'nǎichá', meaning: 'Trà sữa' },
      { hanzi: '一杯', pinyin: 'yì bēi', meaning: 'Một cốc / ly' },
      { hanzi: '少糖', pinyin: 'shǎo táng', meaning: 'Ít đường' },
      { hanzi: '同学', pinyin: 'tóngxué', meaning: 'Bạn học' },
    ],
  },
  {
    id: 'story_orange_cat',
    hskLevel: 1,
    topic: 'Gia đình',
    hanziTitle: '迷路的小橘猫',
    pinyinTitle: 'Mílù de xiǎo júmāo',
    viTitle: 'Chú Mèo Cam Đi Lạc',
    summary: 'Học từ vựng gia đình, vị trí cơ bản và cách hỏi thăm hàng xóm qua câu chuyện tìm mèo.',
    readMinutes: 5,
    chapters: [
      {
        id: 'ch1',
        title: 'Chương 1: Tiếng mèo kêu dưới sân',
        sentences: [
          {
            hanzi: '早上八点，小红在门外听见“喵喵”的声音。',
            pinyin: 'Zǎoshang bā diǎn, Xiǎohóng zài ménwài tīngjiàn “miāomiāo” de shēngyīn.',
            meaning: 'Tám giờ sáng, Tiểu Hồng nghe thấy tiếng “meo meo” ở ngoài cửa.',
          },
          {
            hanzi: '椅子下面坐着一只小小的橘猫，看起来很饿。',
            pinyin: 'Yǐzi xiàmiàn zuòzhe yì zhī xiǎoxiǎo de júmāo, kàn qǐlái hěn è.',
            meaning: 'Dưới chiếc ghế có một chú mèo cam nhỏ đang ngồi, trông rất đói.',
          },
          {
            hanzi: '小红回家拿了一点鱼和温水给小猫吃。',
            pinyin: 'Xiǎohóng huí jiā nále yìdiǎn yú hé wēnshuǐ gěi xiǎomāo chī.',
            meaning: 'Tiểu Hồng về nhà lấy một chút cá và nước ấm cho mèo con ăn.',
          },
        ],
      },
      {
        id: 'ch2',
        title: 'Chương 2: Về nhà cùng chủ nhân',
        sentences: [
          {
            hanzi: '妈妈帮小红问了楼下的王奶奶。',
            pinyin: 'Māma bāng Xiǎohóng wènle lóuxià de Wáng nǎinai.',
            meaning: 'Mẹ giúp Tiểu Hồng hỏi thăm bà Vương ở tầng dưới.',
          },
          {
            hanzi: '王奶奶高兴地说：“这就是我家的小猫！”',
            pinyin: 'Wáng nǎinai gāoxìng de shuō: “Zhè jiùshì wǒ jiā de xiǎomāo!”',
            meaning: 'Bà Vương vui mừng nói: “Đây chính là chú mèo nhà tôi!”',
          },
        ],
      },
    ],
    vocabNotes: [
      { hanzi: '迷路', pinyin: 'mílù', meaning: 'Lạc đường' },
      { hanzi: '下面', pinyin: 'xiàmiàn', meaning: 'Bên dưới' },
      { hanzi: '听见', pinyin: 'tīngjiàn', meaning: 'Nghe thấy' },
      { hanzi: '高兴', pinyin: 'gāoxìng', meaning: 'Vui vẻ' },
    ],
  },
  {
    id: 'story_high_speed_train',
    hskLevel: 2,
    topic: 'Du lịch',
    hanziTitle: '第一次坐高铁',
    pinyinTitle: 'Dì yī cì zuò gāotiě',
    viTitle: 'Lần Đầu Đi Tàu Cao Tốc',
    summary: 'Trải nghiệm mua vé, tìm số ghế và ngắm cảnh qua cửa sổ trong chuyến đi Bắc Kinh – Thượng Hải.',
    readMinutes: 5,
    chapters: [
      {
        id: 'ch1',
        title: 'Chương 1: Chuẩn bị lên tàu',
        sentences: [
          {
            hanzi: '这个周末，我和哥哥一起坐高铁去上海旅游。',
            pinyin: 'Zhège zhōumò, wǒ hé gēge yìqǐ zuò gāotiě qù Shànghǎi lǚyóu.',
            meaning: 'Cuối tuần này, tôi cùng anh trai đi tàu cao tốc tới Thượng Hải du lịch.',
          },
          {
            hanzi: '因为是第一次坐高铁，我们提前一个小时到了车站。',
            pinyin: 'Yīnwèi shì dì yī cì zuò gāotiě, wǒmen tíqián yí gè xiǎoshí dàole chēzhàn.',
            meaning: 'Vì là lần đầu đi tàu cao tốc, chúng tôi tới ga sớm một tiếng.',
          },
          {
            hanzi: '我们的座位在五号车厢，靠窗户，视野非常好。',
            pinyin: 'Wǒmen de zuòwèi zài wǔ hào chēxiāng, kào chuānghù, shìyě fēicháng hǎo.',
            meaning: 'Chỗ ngồi của chúng tôi ở toa số 5, sát cửa sổ, tầm nhìn rất đẹp.',
          },
        ],
      },
      {
        id: 'ch2',
        title: 'Chương 2: Nhanh và êm ái',
        sentences: [
          {
            hanzi: '高铁开得很快，可是车厢里非常安静，也很平稳。',
            pinyin: 'Gāotiě kāi de hěn kuài, kěshì chēxiāng lǐ fēicháng ānjìng, yě hěn píngwěn.',
            meaning: 'Tàu cao tốc chạy rất nhanh, nhưng trong toa rất yên tĩnh và êm ái.',
          },
          {
            hanzi: '不到五个小时，我们就安全地到达了上海。',
            pinyin: 'Bú dào wǔ gè xiǎoshí, wǒmen jiù ānquán de dàodále Shànghǎi.',
            meaning: 'Chưa đầy năm tiếng đồng hồ, chúng tôi đã đến Thượng Hải an toàn.',
          },
        ],
      },
    ],
    vocabNotes: [
      { hanzi: '高铁', pinyin: 'gāotiě', meaning: 'Tàu cao tốc' },
      { hanzi: '提前', pinyin: 'tíqián', meaning: 'Trước thời hạn, sớm hơn' },
      { hanzi: '座位', pinyin: 'zuòwèi', meaning: 'Chỗ ngồi' },
      { hanzi: '安静', pinyin: 'ānjìng', meaning: 'Yên tĩnh' },
    ],
  },
  {
    id: 'story_dumpling_night',
    hskLevel: 2,
    topic: 'Ẩm thực',
    hanziTitle: '周末包饺子',
    pinyinTitle: 'Zhōumò bāo jiǎozi',
    viTitle: 'Cuối Tuần Gói Sủi Cảo',
    summary: 'Từ vựng nấu ăn, hương vị và sinh hoạt cuối tuần ấm áp cùng gia đình bạn người Trung Quốc.',
    readMinutes: 5,
    chapters: [
      {
        id: 'ch1',
        title: 'Chương 1: Chuẩn bị nguyên liệu',
        sentences: [
          {
            hanzi: '星期天上午，张老师请我们去他家学习包饺子。',
            pinyin: 'Xīngqītiān shàngwǔ, Zhāng lǎoshī qǐng wǒmen qù tā jiā xuéxí bāo jiǎozi.',
            meaning: 'Sáng Chủ nhật, thầy Trương mời chúng tôi tới nhà thầy học gói sủi cảo.',
          },
          {
            hanzi: '桌子上放着面粉、青菜、肉和各种调料。',
            pinyin: 'Zhuōzi shàng fàngzhe miànfěn, qīngcài, ròu hé gè zhǒng tiáoliào.',
            meaning: 'Trên bàn bày sẵn bột mì, rau xanh, thịt và các loại gia vị.',
          },
          {
            hanzi: '虽然我包得有点慢，但是大家一边做一边聊天，很有意思。',
            pinyin: 'Suīrán wǒ bāo de yǒudiǎn màn, dànshì dàjiā yìbiān zuò yìbiān liáotiān, hěn yǒu yìsi.',
            meaning: 'Tuy tôi gói hơi chậm, nhưng mọi người vừa làm vừa trò chuyện rất vui.',
          },
        ],
      },
    ],
    vocabNotes: [
      { hanzi: '饺子', pinyin: 'jiǎozi', meaning: 'Sủi cảo, bánh chẻo' },
      { hanzi: '虽然', pinyin: 'suīrán', meaning: 'Tuy rằng' },
      { hanzi: '一边…一边…', pinyin: 'yìbiān… yìbiān…', meaning: 'Vừa… vừa…' },
      { hanzi: '有意思', pinyin: 'yǒu yìsi', meaning: 'Thú vị' },
    ],
  },
  {
    id: 'story_library_rain',
    hskLevel: 3,
    topic: 'Tình bạn',
    hanziTitle: '图书馆的伞',
    pinyinTitle: 'Túshūguǎn de sǎn',
    viTitle: 'Chiếc Ô Ở Thư Viện',
    summary: 'Luyện cấu trúc 把 / 被 và cách kể lại một kỷ niệm nhỏ ngày mưa khi ôn thi.',
    readMinutes: 6,
    chapters: [
      {
        id: 'ch1',
        title: 'Chương 1: Cơn mưa bất chợt',
        sentences: [
          {
            hanzi: '快到期末考试了，每天晚上图书馆里都有很多学生。',
            pinyin: 'Kuài dào qīmò kǎoshì le, měitiān wǎnshang túshūguǎn lǐ dōu yǒu hěn duō xuésheng.',
            meaning: 'Sắp đến kỳ thi cuối kỳ rồi, tối nào trong thư viện cũng có rất nhiều sinh viên.',
          },
          {
            hanzi: '九点半我准备回宿舍的时候，外面突然下起了大雨。',
            pinyin: 'Jiǔ diǎn bàn wǒ zhǔnbèi huí sùshè de shíhou, wàimiàn tūrán xiàqǐle dàyǔ.',
            meaning: 'Chín rưỡi tối lúc tôi chuẩn bị về ký túc xá, bên ngoài bỗng đổ mưa to.',
          },
          {
            hanzi: '偏偏我今天忘了带伞，只能站在门口等雨停。',
            pinyin: 'Piānpiān wǒ jīntiān wàngle dài sǎn, zhǐnéng zhàn zài ménkǒu děng yǔ tíng.',
            meaning: 'Khổ nỗi hôm nay tôi quên mang ô, đành đứng ở cửa chờ tạnh mưa.',
          },
        ],
      },
      {
        id: 'ch2',
        title: 'Chương 2: Tấm lòng ấm áp',
        sentences: [
          {
            hanzi: '这时候，一个女生把她的雨伞借给了我，还约好明天中午再还。',
            pinyin: 'Zhè shíhou, yí gè nǚshēng bǎ tā de yǔsǎn jiègěile wǒ, hái yuēhǎo míngtiān zhōngwǔ zài huán.',
            meaning: 'Lúc này, một bạn nữ cho tôi mượn chiếc ô của bạn ấy, còn hẹn trưa mai trả lại.',
          },
          {
            hanzi: '从那以后，我们成了经常一起复习的好朋友。',
            pinyin: 'Cóng nà yǐhòu, wǒmen chéngle jīngcháng yìqǐ fùxí de hǎo péngyou.',
            meaning: 'Từ đó về sau, chúng tôi trở thành đôi bạn thân thường xuyên ôn bài cùng nhau.',
          },
        ],
      },
    ],
    vocabNotes: [
      { hanzi: '图书馆', pinyin: 'túshūguǎn', meaning: 'Thư viện' },
      { hanzi: '突然', pinyin: 'tūrán', meaning: 'Đột nhiên' },
      { hanzi: '借给', pinyin: 'jiègěi', meaning: 'Cho mượn' },
      { hanzi: '复习', pinyin: 'fùxí', meaning: 'Ôn tập' },
    ],
  },
  {
    id: 'story_morning_market',
    hskLevel: 4,
    topic: 'Văn hóa',
    hanziTitle: '早市里的烟火气',
    pinyinTitle: 'Zǎoshì lǐ de yānhuǒqì',
    viTitle: 'Hơi Ấm Đời Thường Ở Chợ Sáng',
    summary: 'Khám phá nét sinh hoạt buổi sáng, cách mặc cả khéo léo và từ vựng đời sống trình độ trung cấp.',
    readMinutes: 6,
    chapters: [
      {
        id: 'ch1',
        title: 'Chương 1: Sáu giờ sáng ở khu phố cũ',
        sentences: [
          {
            hanzi: '想了解一座城市最真实的生活，最好的办法就是早起去逛一次早市。',
            pinyin: 'Xiǎng liǎojiě yí zuò chéngshì zuì zhēnshí de shēnghuó, zuì hǎo de bànfǎ jiùshì zǎoqǐ qù guàng yí cì zǎoshì.',
            meaning: 'Muốn hiểu cuộc sống chân thực nhất của một thành phố, cách hay nhất là dậy sớm dạo chợ sáng một lần.',
          },
          {
            hanzi: '天刚亮，摊位上已经摆满了新鲜的蔬菜、水果和刚出锅的豆浆油条。',
            pinyin: 'Tiān gāng liàng, tānwèi shàng yǐjīng bǎimǎnle xīnxiān de shūcài, shuǐguǒ hé gāng chūguō de dòujiāng yóutiáo.',
            meaning: 'Trời vừa hửng sáng, trên các sạp hàng đã bày đầy rau tươi, trái cây và sữa đậu nành, quẩy nóng vừa ra lò.',
          },
          {
            hanzi: '无论平时工作多忙，来到这里喝一碗热豆浆，心情都会放松下来。',
            pinyin: 'Wúlùn píngshí gōngzuò duō máng, láidào zhèlǐ hē yì wǎn rè dòujiāng, xīnqíng dōu huì fàngsōng xiàlái.',
            meaning: 'Bất kể ngày thường công việc bận rộn thế nào, tới đây uống một bát sữa đậu nành nóng, tâm trạng đều sẽ thư thái hơn.',
          },
        ],
      },
    ],
    vocabNotes: [
      { hanzi: '了解', pinyin: 'liǎojiě', meaning: 'Hiểu rõ' },
      { hanzi: '新鲜', pinyin: 'xīnxiān', meaning: 'Tươi mới' },
      { hanzi: '无论', pinyin: 'wúlùn', meaning: 'Bất kể, cho dù' },
      { hanzi: '放松', pinyin: 'fàngsōng', meaning: 'Thư giãn' },
    ],
  },
  {
    id: 'story_remote_work',
    hskLevel: 5,
    topic: 'Công việc',
    hanziTitle: '远程办公的平衡',
    pinyinTitle: 'Yuǎnchéng bàngōng de pínghéng',
    viTitle: 'Cân Bằng Khi Làm Việc Từ Xa',
    summary: 'Bài đọc phân tích thói quen quản lý thời gian, giao tiếp nhóm và giữ kỷ luật khi làm việc tại nhà.',
    readMinutes: 7,
    chapters: [
      {
        id: 'ch1',
        title: 'Chương 1: Ranh giới giữa công việc và nghỉ ngơi',
        sentences: [
          {
            hanzi: '近年来，越来越多的公司开始采用灵活办公或远程办公的模式。',
            pinyin: 'Jìnnián lái, yuèláiyuè duō de gōngsī kāishǐ cǎiyòng línghuó bàngōng huò yuǎnchéng bàngōng de móshì.',
            meaning: 'Những năm gần đây, ngày càng nhiều công ty áp dụng mô hình làm việc linh hoạt hoặc làm việc từ xa.',
          },
          {
            hanzi: '虽然省去了每天通勤的时间，但如果缺乏自律，工作与生活的界限很容易变得模糊。',
            pinyin: 'Suīrán shěngqùle měitiān tōngqín de shíjiān, dàn rúguǒ quēfá zìlǜ, gōngzuò yǔ shēnghuó de jièxiàn hěn róngyì biànde móhu.',
            meaning: 'Tuy tiết kiệm được thời gian đi lại hằng ngày, nhưng nếu thiếu kỷ luật, ranh giới giữa công việc và cuộc sống rất dễ trở nên mờ nhạt.',
          },
          {
            hanzi: '保持固定作息、明确每日目标，是提升效率的关键所在。',
            pinyin: 'Bǎochí gùdìng zuòxī, míngquè měirì mùbiāo, shì tíshēng xiàolǜ de guānjiàn suǒzài.',
            meaning: 'Duy trì giờ giấc sinh hoạt cố định và xác định rõ mục tiêu hằng ngày là chìa khóa nâng cao hiệu suất.',
          },
        ],
      },
    ],
    vocabNotes: [
      { hanzi: '采用', pinyin: 'cǎiyòng', meaning: 'Áp dụng' },
      { hanzi: '缺乏', pinyin: 'quēfá', meaning: 'Thiếu hụt' },
      { hanzi: '界限', pinyin: 'jièxiàn', meaning: 'Ranh giới' },
      { hanzi: '效率', pinyin: 'xiàolǜ', meaning: 'Hiệu suất' },
    ],
  },
  {
    id: 'story_urban_heritage',
    hskLevel: 6,
    topic: 'Xã hội',
    hanziTitle: '老街区的新生',
    pinyinTitle: 'Lǎo jiēqū de xīnshēng',
    viTitle: 'Sức Sống Mới Của Khu Phố Cổ',
    summary: 'Bài viết nghị luận về việc bảo tồn kiến trúc truyền thống song hành cùng không gian sáng tạo hiện đại.',
    readMinutes: 7,
    chapters: [
      {
        id: 'ch1',
        title: 'Chương 1: Bảo tồn hay đổi mới',
        sentences: [
          {
            hanzi: '城市更新并不意味着将历史建筑推倒重来，而是在保留文化记忆的同时注入当代活力。',
            pinyin: 'Chéngshì gēngxīn bìng bù yìwèizhe jiāng lìshǐ jiànzhù tuīdǎo chónglái, ér shì zài bǎoliú wénhuà jìyì de tóngshí zhùrù dāngdài huólì.',
            meaning: 'Chỉnh trang đô thị không có nghĩa là phá bỏ kiến trúc lịch sử để làm lại từ đầu, mà là vừa giữ gìn ký ức văn hóa vừa thổi vào sức sống đương đại.',
          },
          {
            hanzi: '当百年老屋化身为独立书店与社区美术馆，传统与现代便达成了巧妙的共鸣。',
            pinyin: 'Dāng bǎinián lǎowū huàshēn wéi dúlì shūdiàn yǔ shèqū měishùguǎn, chuántǒng yǔ xiàndài biàn dáchéngle qiǎomiào de gòngmíng.',
            meaning: 'Khi những ngôi nhà cổ trăm tuổi hóa thân thành hiệu sách độc lập và bảo tàng nghệ thuật cộng đồng, truyền thống và hiện đại đã tạo nên sự cộng hưởng tinh tế.',
          },
        ],
      },
    ],
    vocabNotes: [
      { hanzi: '意味着', pinyin: 'yìwèizhe', meaning: 'Có nghĩa là' },
      { hanzi: '保留', pinyin: 'bǎoliú', meaning: 'Bảo lưu, giữ lại' },
      { hanzi: '独立', pinyin: 'dúlì', meaning: 'Độc lập' },
      { hanzi: '共鸣', pinyin: 'gòngmíng', meaning: 'Cộng hưởng, đồng cảm' },
    ],
  },
];
