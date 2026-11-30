-- Add reviewed photographs to 259 catalog entries, including products in saved carts.
-- For assorted items the photo shows a listed variety. Ralph's Gala uses loose BC Gala fruit.
with reviewed_images (
  id, expected_english_name, expected_korean_name, expected_unit, expected_brand,
  expected_category, image_url, donor_id
) as (
  values
    -- 100% Pure Sesame Oil · 마루혼 참기름 1.65L · EA | existing catalog image
    ('00002202-7436-4b1b-b970-4d38f281af3e', 'Maruhon 100% Pure Sesame Oil (1.65 l)', '마루혼 참기름', '1.65 L', null, 'Grocery',
     'https://hannamsm.com/cms-assets/img/item_image/grocery/856165008227.jpg', '920f5729-45be-4508-9b1d-1936413e2435'),
    -- Pears - Ya, Fresh, 235 Gram | https://www.pricesmartfoods.com/product/fresh-ya-pears-id-4890
    ('014099aa-6bfb-480c-99b5-09a9859e1af6', 'Ya Pears', '야배', 'LB', null, 'Produce',
     'https://images.cdn.saveonfoods.com/cell/4890.jpg', null),
    -- HAEPYO SUNCHANG GUNG RED PEPPER PASTE 3KG · 해표 순창궁 태양초 고추장 3KG | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=8801075010961&BrandNo=002&LangCode=EN
    ('0233b251-9e52-4f47-9058-63b9d5e2c6ea', 'Haepyo Red Pepper Paste (3 kg)', '해표 순창궁 태양초 고추장', '3 kg', null, 'Sauces & Condiments',
     'https://www.galleriasm.com/images/Product/8801075010961.jpg', null),
    -- Chosen Foods - Avocado Oil, 750 Millilitre | https://www.pricesmartfoods.com/product/chosen-foods-avocado-oil-id-00853807005828
    ('025fd285-7372-42a5-852f-1d6b2efe7a6d', 'Chosen Foods Avocado Oil', '초슨푸즈 아보카도 오일 750mL (회원가 $16.97, 일반 행사 가격 $17.57)', 'EA', null, 'Grocery',
     'https://images.cdn.saveonfoods.com/cell/00853807005828.jpg', null),
    -- Rabbit River Farms - Organic Free Range Large Brown Eggs, 12 Each | https://www.pricesmartfoods.com/product/rabbit-river-farms-organic-free-range-large-brown-eggs-id-00620580000025
    ('02e0097d-3640-4301-94ad-a69a99cce674', 'GV Rabbit River Free Range Organic Eggs Brown L', '', 'ea', null, 'Produce',
     'https://images.cdn.saveonfoods.com/cell/00620580000025.jpg', null),
    -- ORION - Squid peanut ball snack, 7 Each | https://www.pricesmartfoods.com/product/orion-squid-peanut-ball-snack-id-08801117984410
    ('032151d2-cc92-4c2f-ae37-6141cacb01f2', 'Orion Peanut Ball (7 x 98 g)', '오리온 오징어땅콩', '7 x 98 g', null, 'Snacks',
     'https://images.cdn.saveonfoods.com/cell/08801117984410.jpg', null),
    -- Asian Pear · 가을햇살 명품배 7-8과 · BOX | existing catalog image
    ('0492dd85-2b0f-4921-b0d9-ed445fb29b3b', 'Asian Pear (7- (8 ct)', '가을햇살 명품배 7-8과', '7-8 ct', null, 'Produce',
     'https://hannamsm.com/cms-assets/img/item_image/vegi/44092.jpg', '67e319b9-7b6e-4fa1-a50e-dde75d7cbd6f'),
    -- TRIANGLE KIMBAP TUNA MAYO · 삼각김밥 참치마요 | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=100001196051&BrandNo=002&LangCode=EN
    ('04aefda0-ff7d-44df-9309-f9b55fac4dfc', 'Tuna Mayo Triangle Kimbap', '참치마요 삼각김밥', '160 g', null, 'Ready-to-Eat',
     'https://www.galleriasm.com/images/Product/100001196051.jpg', null),
    -- Kerasys - Moisturizing Conditioner, 600 Millilitre | https://www.pricesmartfoods.com/product/kerasys-moisturizing-conditioner-id-08801046849682
    ('04af27f8-e73a-43d7-924d-21bac7dd90ab', 'Kerasys Shampoo/Conditioner', '케라시스 샴푸/컨디셔너', '600ml', null, 'Personal Care',
     'https://images.cdn.saveonfoods.com/cell/08801046849682.jpg', null),
    -- LOTTE ORIGINAL PEPERO 47G · 롯데 오리지널 빼빼로 47G | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=8801062267675&BrandNo=002&LangCode=EN
    ('05640f4b-0f83-4a61-a993-869cfaf2bce9', 'Pepero (2 kinds)', '롯데 빼빼로 오리지널/아몬드', 'L', null, 'Grocery',
     'https://www.galleriasm.com/images/Product/8801062267675.jpg', null),
    -- LAY`S Classic Chips(Family size) 235G · 레이스 클래식(패밀리 사이즈) 235G | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=060410047019&BrandNo=002&LangCode=EN
    ('05efa0ad-3f56-4b76-a3ef-7863948c11e3', 'Lay''s Potato Chips, Family Size, Selected Varieties', '레이즈 패밀리 사이즈 감자칩', '220 g or 235 g; 2 for', null, 'Grocery',
     'https://www.galleriasm.com/images/Product/060410047019.jpg', null),
    -- Ong Choy - Fresh, 1 Each | https://www.pricesmartfoods.com/product/fresh-psf-ong-choy-id-3162
    ('063e1222-ce2b-4bf1-b55f-a9261d5a60e6', 'Local Ong Choy', '로컬 공심채', 'lb', null, 'Produce',
     'https://images.cdn.saveonfoods.com/cell/3162.jpg', null),
    -- Yellow Onion · 노란 양파 · 3 lb bag | existing catalog image
    ('06fa415c-a2d2-4f1b-af00-1c60ca7c5d2f', 'YELLOW ONION BAG', '노란 양파 망', 'PKG', null, 'Produce',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261003-round2-1/73d237c4-c0da-4cc7-8fce-2261c8e607c4.jpg', '73d237c4-c0da-4cc7-8fce-2261c8e607c4'),
    -- Watermelon · 수박 · each | existing catalog image
    ('076de02c-568d-4b06-ac93-d9a4ab588311', 'Watermelon', '수박', '10 lb up / ea', null, 'Produce',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261008-round3-3/6b2f8fb2-06cd-48e0-98ce-dc972208d219.jpg', '6b2f8fb2-06cd-48e0-98ce-dc972208d219'),
    -- HERSHEYS CHOCOLATE CHIP COOKIES 144G · 허쉬 초콜릿칩 쿠키 144G | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=8809256677347&BrandNo=002&LangCode=EN
    ('0945fdd3-45d4-49da-b4d4-c2c380bf2387', 'Hershey''s Chocolate Chip Cookies (Box)', '허쉬 초콜릿칩 쿠키 박스', '2 kinds / ea', null, 'Snack',
     'https://www.galleriasm.com/images/Product/8809256677347.jpg', null),
    -- Lotte Milkis · 롯데 밀키스 · 250 ml x 6 | existing catalog image
    ('097af3eb-71c9-4206-8490-38bbd64ccfb9', 'Lotte Milkis (6 x 250 ml)', '롯데 밀키스', '6 x 250 mL', null, 'Beverages',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261008-round3-5/d633415b-cfd3-4884-9f2d-a4a8248907e9.jpg', 'd633415b-cfd3-4884-9f2d-a4a8248907e9'),
    -- ORION - Turtle Chips Corn Soup Flavour, 160 Gram | https://www.pricesmartfoods.com/product/orion-orion-turtle-chips-corn-soup-flv-id-08801117784508
    ('0c42a3df-c77a-4430-87d2-679e3bb4fb7d', 'Orion Turtle Chips Corn Soup / Chocolate Churros 160 g', '오리온 꼬북칩 콘스프·초코츄러스 160g', 'EA', null, 'Snacks',
     'https://images.cdn.saveonfoods.com/cell/08801117784508.jpg', null),
    -- Antibacterial Wipes 80pc · 维达消毒湿巾 · ea | existing catalog image
    ('0c8d52bb-b41e-4b9b-ba71-83da424841ea', 'Vinda Antibacterial Wipes', '빈다 항균 물티슈', '80 pcs', null, 'Household',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/onsale-20260927/dd21551c-d15a-4373-ac2b-674199a3e295.webp', 'dd21551c-d15a-4373-ac2b-674199a3e295'),
    -- Kokumori - Vegetarian Black Vinegar, 300 Millilitre | https://www.pricesmartfoods.com/product/kokumori-vegetarian-black-vinegar-id-04715351501026
    ('0dfd6f4b-eba1-4e75-b446-1fe1d6006bb7', 'Kokumori Vegetarian Black Vinegar', '코쿠모리 채식 흑초 300mL', 'EA', null, 'Grocery',
     'https://images.cdn.saveonfoods.com/cell/04715351501026.jpg', null),
    -- SAM SU GAB SAN SWEET RICE 15LB · 삼수갑산 찹쌀 15LB | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=0761898654569&BrandNo=002&LangCode=EN
    ('0e7f6da6-184c-47ae-98a7-9d45926fcc6f', 'Sansui Sweet Rice / Brown Sweet Rice', '삼수갑산 찹쌀/현미찹쌀', '15 lb', null, 'Rice & Grains',
     'https://www.galleriasm.com/images/Product/0761898654569.jpg', null),
    -- Fraser Valley - Specialty Chicken - Loong Kong, 1.3 Kilogram | https://www.pricesmartfoods.com/product/fraser-valley-specialty-chicken-loong-kong-id-00268180000009
    ('0efcfdd0-afbd-412b-bf2f-8f0e7b82b181', 'Fresh Fraser Valley Specialty Chicken - Loong Kong', '新鮮山水風味雞肉', 'lb', null, 'Meat',
     'https://images.cdn.saveonfoods.com/cell/00268180000009.jpg', null),
    -- INTCO - Disposable Nitrile Exam Gloves L, 100 Each | https://www.pricesmartfoods.com/product/intco-disposable-nitrile-exam-gloves-l-id-00810089660602
    ('0f49d42d-cc35-474d-a095-c662edf225d1', 'Intco Disposable Nitrile Exam Gloves (100pcs)', '', '100pcs', null, 'Houseware',
     'https://images.cdn.saveonfoods.com/cell/00810089660602.jpg', null),
    -- Blueberries - Fresh, 1 Pint, 1 Each | https://www.pricesmartfoods.com/product/blueberries-fresh-1-pint-id-00033383222011
    ('0f7ca989-dc2c-4dad-bd15-96ab87daa222', 'Blueberries', '블루베리', '1 pint', null, 'Produce',
     'https://images.cdn.saveonfoods.com/cell/00033383222011.jpg', null),
    -- PriceSmart Foods - Sesame Ball with Red Bean Paste, 6 Each | https://www.pricesmartfoods.com/product/pricesmart-foods-sesame-ball-with-red-bean-paste-id-00273620000006
    ('1032de8e-ee49-490f-ab41-a51bbd3ddb44', 'Sesame Ball with Red Bean Paste', '팥소 참깨 경단 6개', 'PKG', null, 'Deli',
     'https://images.cdn.saveonfoods.com/cell/00273620000006.jpg', null),
    -- PriceSmart Foods - Large Sushi Combo, 11 pcs, 1 Each | https://www.pricesmartfoods.com/product/deli-sushi-combo-11-pcs-large-id-00299390000008
    ('10dbd83d-d0e1-4cc6-aecc-3eae219adcfb', 'Sushi Combo Large', '모둠 초밥 대형 11개', 'PKG', null, 'Deli',
     'https://images.cdn.saveonfoods.com/cell/00299390000008.jpg', null),
    -- Gerber - Graduates Puffs - Banana Flavour, 42 Gram | https://www.pricesmartfoods.com/product/gerber-graduates-puffs-banana-flavour-id-00015000045906
    ('125f71ed-e410-4935-af47-50e296c93a43', 'Gerber Graduates Lil'' Puffs Selected Varieties', '거버 그래듀에이츠 릴 퍼프', '42g', null, 'Health',
     'https://images.cdn.saveonfoods.com/cell/00015000045906.jpg', null),
    -- Lao Jie Kou - Tea Roasted Peanuts (In Shell), 500 Gram | https://www.pricesmartfoods.com/product/lao-jie-kou-tea-roasted-peanuts-in-shell-id-00800794103778
    ('1359d766-7807-4608-82e6-2f907bf0f068', 'Lao Jie Kou Tea Roasted Peanuts in Shell', '라오제커우 차향 껍질째 볶은 땅콩 500g', 'EA', null, 'Grocery',
     'https://images.cdn.saveonfoods.com/cell/00800794103778.jpg', null),
    -- Shirakiku Sushi Rice (6.8 kg) · 雪花米 · 6.8kg | existing catalog image
    ('140254f8-00da-4cc0-8314-34b8d2bdbf45', 'Shirakiku Sushi Rice', '시라키쿠 초밥용 쌀 6.81kg', 'EA', null, 'Grocery',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261003-round2-1/e5425c71-f15a-45ee-971e-7759d27c0b82.jpg', 'e5425c71-f15a-45ee-971e-7759d27c0b82'),
    -- HaiDiLao - Tomato Hot Pot Base Value Pack, 900 Gram | https://www.pricesmartfoods.com/product/haidilao-tomato-hot-pot-base-value-pack-id-06977694771919
    ('1702d43d-6b22-4240-a8dd-eb1c6c9032f4', 'HaiDiLao Tomato Hot Pot Base Value Pack', '하이디라오 토마토 훠궈 육수 베이스 900g', 'EA', null, 'Grocery',
     'https://images.cdn.saveonfoods.com/cell/06977694771919.jpg', null),
    -- Zespri - Gold Kiwi, 1.8 Pound | https://www.pricesmartfoods.com/product/zespri-kiwifruit-psf-zespri-gold-kiwi-export-for-japan-id-04571356656280
    ('18ab15ec-a38b-48c3-b1a6-41ecc9618db0', 'Zespri NZ Gold Kiwi (Export for Japan)', '제스프리 뉴질랜드 골드키위 일본 수출용', '1.8 lb', null, 'Produce',
     'https://images.cdn.saveonfoods.com/cell/04571356656280.jpg', null),
    -- Sunrise - Traditional Tofu, 700 Gram | https://www.pricesmartfoods.com/product/sunrise-sunrise-traditional-tofu-fresh-pack-id-00057864000097
    ('19049cff-63e5-4d19-8c43-9187c48c22c8', 'SUNRISE TRADITIONAL TOFU', '선라이즈 전통 두부 700g', '2 FOR', null, 'Grocery',
     'https://images.cdn.saveonfoods.com/cell/00057864000097.jpg', null),
    -- S&B Crunchy Garlic with Chili Oil · ea | existing catalog image
    ('190c4aee-4155-474d-b837-15e48be9f785', 'S&B Crunchy Garlic with Chili Oil', '에스앤비 크런치 마늘 칠리오일', '110 g / 2 kinds', null, 'Grocery',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261008-round2-remaining/7b7cb915-4c42-4d3d-8850-22dbb6b8c270.jpg', '7b7cb915-4c42-4d3d-8850-22dbb6b8c270'),
    -- SRS Salted Flounder (400 g) · 400 g | existing catalog image
    ('199b6d40-9ee0-4046-ab91-b8f0f92f58b0', 'SRS Frozen Salted Flounder', '', 'ea', null, 'Seafood',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/verified-sale/20261009040000/7b459582-11dd-47fe-a7e2-9e6d34cf4b64.webp', '7b459582-11dd-47fe-a7e2-9e6d34cf4b64'),
    -- Bake Shop - Dubai Chocolate Cheesecake, 1 Each | https://www.pricesmartfoods.com/product/bake-shop-dubai-chocolate-cheesecake-id-00062639416072
    ('1e4eec22-8939-4b22-b75a-2964d0297750', 'Dubai Chocolate Cheesecake', '두바이 초콜릿 치즈케이크 3인치', 'EA', null, 'Bakery',
     'https://images.cdn.saveonfoods.com/cell/00062639416072.jpg', null),
    -- SUHYUP SOY SAUCE & SPICY SAUCE MARINATED CRAB SET 1.3KG · 수협 간장게장 양념게장 세트 1.3KG | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=8809980220604&BrandNo=002&LangCode=EN
    ('216439c2-4a26-4369-88a5-5d416daa4d87', 'Marinated Crab (Soy Sauce/Spicy)', '수협 간장게장/양념게장', 'PK', null, 'Grocery',
     'https://www.galleriasm.com/images/Product/8809980220604.jpg', null),
    -- Dettol Laundry Detergent Lemon (1500 ml) · 데톨 세탁세제 레몬향 1500mL · ea | existing catalog image
    ('218d8caa-59ec-46bb-8409-24c14a8416de', 'Dettol Laundry Detergent Lemon', '데톨 레몬향 액체 세탁세제 1500mL', 'EA', null, 'Household',
     'https://images.cdn.saveonfoods.com/cell/06974352530031.jpg', 'ae109654-1e4c-4c78-ad9f-53f693570d3a'),
    -- CROWN SANDO CREAM 161G · 크라운 산도크림 161G | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=8801111917469&BrandNo=002&LangCode=EN
    ('23091f38-23e5-45ff-8952-0afda53bfd91', 'CRW Sando - 2 Kinds', '크라운 산도 2종', '161 g', null, 'Snack',
     'https://www.galleriasm.com/images/Product/8801111917469.JPG', null),
    -- PALDO ILPUM JJAJANG NOODLE MULTI 200G*4 · 팔도 일품 짜장면 멀티 200G*4 | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=648436104222&BrandNo=002&LangCode=EN
    ('268ab723-34c8-4e4f-b80c-b293f7a03132', 'Ramyun Multipack(2 kinds)', '팔도 일품 짜장면/해물라면 멀티팩', 'pk', null, 'Grocery',
     'https://www.galleriasm.com/images/Product/648436104222.JPG', null),
    -- PMO Firm / Soft Tofu · 풀무원 두부 (부침용/찌개용) · EA | existing catalog image
    ('271be19f-d8cb-46ed-aa9e-dfc63f65a5b1', 'Pulmuone Firm / Soft Tofu 16 oz', '풀무원 두부 부침용·찌개용 16온스', 'EA', null, 'Dairy',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/onsale-20260927/3c5a0053-098c-488e-a370-d4d058453881.webp', '3c5a0053-098c-488e-a370-d4d058453881'),
    -- Rice Noodle (3 kinds) (92 g x 6) · 백제 쌀국수 3종 92g X 6 · 92 g x 6 | existing catalog image
    ('29818e1a-0f8d-4729-838d-d0275c9c4201', 'Rice Noodle (3 kinds)', '쌀국수 3종', '92g x 6', null, 'Grocery',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/verified-sale/20261009040000/f5aaa345-fa63-47e9-8f69-fc16440e1070.webp', 'f5aaa345-fa63-47e9-8f69-fc16440e1070'),
    -- Fisherman's Wharf - Taiwan Style Dumpling Pork & Cabbage, 625 Gram | https://www.pricesmartfoods.com/product/fishermans-wharf-taiwan-style-dumpling-pork-&-cabbage-id-00896774000762
    ('2a55ae1f-c96c-4ab9-b396-03346f282f01', 'Fisherman''s Wharf Taiwan Style Dumpling Pork and Cabbage', '피셔맨스워프 대만식 돼지고기 양배추 만두 625g', 'EA', null, 'Frozen Food',
     'https://images.cdn.saveonfoods.com/cell/00896774000762.jpg', null),
    -- Yumi - Organic Watermelon Seedless, 5 Kilogram | https://www.pricesmartfoods.com/product/yumi-organic-watermelon-seedless-id-85088
    ('2c20799a-4ee7-428f-a33c-0ac921a44614', 'Yumi Black Watermelon', '유기농 유미 검정수박', 'per lb', null, 'Produce',
     'https://images.cdn.saveonfoods.com/cell/85088.jpg', null),
    -- Haitai Matdongsan Snack 300G · 해태 맛동산 300G | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=8801019603440&BrandNo=002&LangCode=EN
    ('2d292c54-e11e-4c9b-b3ab-b3ec351a4b6f', 'Haetae Matdongsan (300 g)', '해태 맛동산', '300 g', null, 'Snacks',
     'https://www.galleriasm.com/images/Product/8801019603440.jpg', null),
    -- KIKKOMAN SOY SAUCE LITE SODIUM 1.89L · 키코만 저염 간장 1.89L | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=041390001000&BrandNo=002&LangCode=EN
    ('2dd5eeb9-e820-4c71-b3ed-5a1a363f87cc', 'Kikkoman Less Sodium Soy Sauce', '기꼬만 저염 간장 1.89L (회원가 $12.97, 일반 행사 가격 $13.97)', 'EA', null, 'Grocery',
     'https://www.galleriasm.com/images/Product/041390001000.jpg', null),
    -- SRS Sliced Cabbage Kimchi (800 g) · 800 g | existing catalog image
    ('2eb534f7-5c8a-4b39-b8e0-1d7990f21316', 'SRS Sliced Cabbage Kimchi', '수라상 맛김치', '800 g', null, 'Kimchi',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/verified-sale/20261009040000/85aed38f-3b02-47d4-a11b-300a065f6b29.webp', '85aed38f-3b02-47d4-a11b-300a065f6b29'),
    -- UNICO SUNFLOWER OIL 3L · UNICO 해바기씨 오일 3L | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=067800001019&BrandNo=002&LangCode=EN
    ('2edb6b18-f4af-4a9b-becf-59e44458c7da', 'Unico Vegetable Oil / Sunflower Oil', '유니코 식용유 또는 해바라기유', '2 L/3 L', null, 'Grocery',
     'https://www.galleriasm.com/images/Product/067800001019.jpg', null),
    -- Knorr Chicken Broth Mix · 크노르 치킨 브로스 믹스 · 1 kg | existing catalog image
    ('2f0e1ab7-eaf9-46e8-ad46-89ba6714cec1', 'Knorr Chicken Broth Mix', '크노르 치킨 육수 분말 1kg', 'EA', null, 'Grocery',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261003-round2-1/62dcb2aa-c0fd-49b6-839e-345a0c39e6e0.jpg', '62dcb2aa-c0fd-49b6-839e-345a0c39e6e0'),
    -- Avocado · 아보카도 · 4's | existing catalog image
    ('2fda73aa-8877-458d-b008-df129b1004b8', 'Avocado, Large (4 ct)', '아보카도 4’s(L)', '4 ct', null, 'Produce',
     'https://hannamsm.com/cms-assets/img/item_image/vegi/033383401577.png', 'f697f3bb-453c-4b6f-b74a-105a0989700c'),
    -- Sweet Australian Mandarin · lb | existing catalog image
    ('2ffc0682-865a-481d-9e26-1faa360f84f7', 'Australian Mandarin', '호주산 만다린', 'LB', null, 'Produce',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/onsale-20260927/b856c53c-7739-40df-a640-f4cbd59554f2.webp', 'b856c53c-7739-40df-a640-f4cbd59554f2'),
    -- Shine Muscat · 샤인머스캣 450g · PK | existing catalog image
    ('309f485c-131e-4c95-9e82-da44efe0a59f', 'Shine Muscat (450 g)', '샤인머스캣 450g', '450 g', null, 'Produce',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261003-round2-1/351cd134-8eed-4199-ace5-c022cfe8916e.jpg', '351cd134-8eed-4199-ace5-c022cfe8916e'),
    -- Jin Qiu Yue - Brown Asian Pear, 3 Each | https://www.pricesmartfoods.com/product/jin-qiu-yue-brown-asian-pear-id-06937374900640
    ('31139656-fd5a-4f15-9ea1-d5130c041b95', 'Singo Pear (Jin Qiu Yue) 3PC', '金秋聖女梨', 'ea', null, 'Produce',
     'https://images.cdn.saveonfoods.com/cell/06937374900640.jpg', null),
    -- INTCO - Disposable Nitrile Exam Gloves L, 100 Each | https://www.pricesmartfoods.com/product/intco-disposable-nitrile-exam-gloves-l-id-00810089660602
    ('318f26a4-e7b4-4dba-97e7-3df000509b2d', 'Disposable Nitrile Exam Gloves 100pcs', '一次性丁腈手套 (中大) 100pcs', 'ea', null, 'Houseware',
     'https://images.cdn.saveonfoods.com/cell/00810089660602.jpg', null),
    -- ASSI YOGURT DRINK 1575ML · 아씨 요구르트 오리지널 25입 1575ML | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=081652299035&BrandNo=002&LangCode=EN
    ('333fa705-95d4-46bb-a078-bdcaafbfe21f', 'Assi Yogurt Drink (25 x 63 ml)', '아씨 요구르트', '25 x 63 mL', null, 'Beverages',
     'https://www.galleriasm.com/images/Product/081652299035.jpg', null),
    -- CHORIPDONG SANUKI UDON 250G*5 · 초립동이 사누끼 우동 250G*5 | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=761898650097&BrandNo=002&LangCode=EN
    ('33b724fb-5585-4d75-9668-a4436e5dd172', 'Choripdong Sanuki Udon Noodles 250 g x 5', '초립동 사누끼 냉동우동 250g×5봉', 'PK', null, 'Frozen Food',
     'https://www.galleriasm.com/images/Product/761898650097.jpg', null),
    -- PULMUONE COLD NOODLE 990G · PULMUONE 평양물냉면 990G | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=8801114305812&BrandNo=002&LangCode=EN
    ('377b06a8-4536-419d-97dc-8c8f9de37051', 'Pulmuone Cold Noodles - 3 Flavours', '풀무원 냉면 3종', '460 g-1020 g pack', null, 'Frozen',
     'https://www.galleriasm.com/images/Product/8801114305812.jpg', null),
    -- LAY`S Classic Chips(Family size) 235G · 레이스 클래식(패밀리 사이즈) 235G | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=060410047019&BrandNo=002&LangCode=EN
    ('37d50fdb-be62-497c-9e2a-d49bb4859d9a', 'Lay''s Potato Chips Family Size, Selected Varieties', '레이즈 감자칩 패밀리 사이즈', '220g or 235g', null, 'Snack',
     'https://www.galleriasm.com/images/Product/060410047019.jpg', null),
    -- ORION - Chocomont Biscuit, 144 Gram | https://www.pricesmartfoods.com/product/orion-chocomont-biscuit-id-08801117956509
    ('39788f72-a79d-4172-b375-bec61ee7e9d1', 'Orion Chocomont Biscuit', '오리온 초코몽 비스킷 144g', 'EA', null, 'Grocery',
     'https://images.cdn.saveonfoods.com/cell/08801117956509.jpg', null),
    -- CJ Chun Ha Il Mi Rice · CJ 천하일미 쌀 · 15 lb | existing catalog image
    ('3a4b3c77-75f3-43e8-b33c-30d6c54c8434', 'CJ CHUN HA IL MI RICE', '천하일미', 'pkg', null, 'Grocery',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261008-round2-remaining/624fc3f5-37ba-4bf1-a34a-8c332e25362f.jpg', '624fc3f5-37ba-4bf1-a34a-8c332e25362f'),
    -- Harim Ginseng Chicken Stew · 하림 즉석 삼계탕 · 800g | existing catalog image
    ('3a56b2eb-1841-4eb8-9e6e-af96e6ee8c56', 'Harim Ginseng Chicken Stew Original (800 g)', '하림 삼계탕 오리지널', '800 g', null, 'Ready Meals',
     'https://images.cdn.saveonfoods.com/cell/08801492375278.jpg', '976bc972-63ba-4dbd-9a06-92a91302e279'),
    -- SmartChoice Frozen Sea Bass Seasoned · 스마트초이스 냉동 양념 농어 · 400g | existing catalog image
    ('3b6bca19-69d0-42e2-9ce2-fd8cc860f724', 'Seasoned Seabass (Frozen)', '냉동 양념 농어', '400g / member price', null, 'Seafood',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261008-round3-4/b3afaff9-dc09-4495-bb1b-c69f32708b31.jpg', 'b3afaff9-dc09-4495-bb1b-c69f32708b31'),
    -- Nongshim - Shrimp Spicy Bowl Noodle, 86 Gram | https://www.pricesmartfoods.com/product/nongshim-shrimp-spicy-bowl-noodle-id-00031146009633
    ('3b880bcf-1968-4380-988c-10751325a82a', 'Nongshim Bowl Noodle', '農心碗麵', '75g/86g', null, 'Grocery',
     'https://images.cdn.saveonfoods.com/cell/00031146009633.jpg', null),
    -- Jin's Farm Napa Cabbage · 진스농장 배추 · 40 lb box | existing catalog image
    ('3d4ef722-1e99-4a13-b079-b2339c2e81be', 'Jin''s Napa Cabbage / Radish', '진스농장 배추/무', '40 lb box', null, 'Produce',
     'https://images.cdn.saveonfoods.com/cell/9855.jpg', 'f84906d5-24cf-4680-9ca8-a381c78b9f10'),
    -- SEEDLESS BLACK GRAPES 1LB · 씨없는 흑포도 1LB | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=514&BrandNo=002&LangCode=EN
    ('3ea8601e-0309-4974-9d51-db25580defcc', 'Red Grapes / Black Grapes Seedless', '미국산 씨 없는 적포도·흑포도', 'LB', null, 'Produce',
     'https://www.galleriasm.com/images/Product/514.jpg', null),
    -- Kyong Gi Rice · 경기미 · 40 lb | existing catalog image
    ('3edfeaae-f16e-4d31-9aeb-2e0ced5f2f74', 'Kyong Gi Rice 40 lb', '경기미 쌀 40파운드 (2개 한정)', 'BAG', null, 'Grocery',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261003-round2-1/909884c1-796c-488d-8ba8-a41e28e2cec7.jpg', '909884c1-796c-488d-8ba8-a41e28e2cec7'),
    -- Savoury Choice Beef Short Plate Combo Pack · 五花肉五花牛肉组合包 · ea | existing catalog image
    ('3f38b505-ced7-4e8e-a145-e9fc22779fab', 'Savoury Choice Beef Short Plate Combo Pack', '세이버리 초이스 냉동 소고기 차돌박이 콤보팩', '340g', null, 'Meat',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261003-round2-1/df9880b1-672d-473a-93dc-09bff84e3a07.jpg', 'df9880b1-672d-473a-93dc-09bff84e3a07'),
    -- Strawberries - Fresh, 1lb, 1 Each | https://www.pricesmartfoods.com/product/strawberries-fresh-1lb-id-00033383200279
    ('3f7bc241-634c-4d5f-ac82-2b4ed029d3be', 'Strawberries 1lb / Blueberries 1 Pint / Blackberries 170g', '딸기 블루베리 블랙베리 믹스', 'mixed packs', null, 'Produce',
     'https://images.cdn.saveonfoods.com/cell/00033383200279.jpg', null),
    -- Listerine Coolmint Mouthwash · 리스테린 쿨민트 구강청결제 · 1L | existing catalog image
    ('40c18e2f-da36-4dc5-b96d-3f7be0f8e58d', 'Listerine mouthwash, selected varieties', '리스테린 가글', '1 L', null, 'Personal Care',
     'https://images.cdn.saveonfoods.com/cell/00063793707402.jpg', '4daf0da2-cd08-4052-aa90-b6daac1f7927'),
    -- ORION SNACK SUN GARLIC BAGUETTE 135G · 오리온 썬 갈릭바게트맛 135G | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=8801117681906&BrandNo=002&LangCode=EN
    ('41add5e0-1f4d-495e-a7da-45110f39173e', 'Orion Sun Chips Garlic Baguette 135 g', '오리온 썬칩 갈릭바게트 135g', 'EA', null, 'Snacks',
     'https://www.galleriasm.com/images/Product/8801117681906.jpg', null),
    -- Mong Cracker (4 Flavours) (300 g) · 오스낵) 옛날과자 (고구마/김맛/소라/오란디) · 300G | existing catalog image
    ('42d8508c-79d5-4900-87a2-0beeec528519', 'OSM Mong Cracker 4 Flavours', '오스낵 몽 크래커 4종', '300g', null, 'Snacks',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261003-round2-2/1ce850af-2dfe-4483-907b-681a40b28e37.jpg', '1ce850af-2dfe-4483-907b-681a40b28e37'),
    -- Sun On SHANGHAI STYLE  NOODLES 450G · 선온푸드 상하이스타일 가는국수 450G | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=775864181959&BrandNo=002&LangCode=EN
    ('4878c7a7-1c17-4b59-b803-3dec718d8e0a', 'Sun On Shanghai Style Noodle', '선온 상하이식 국수 450~454g', 'EA', null, 'Grocery',
     'https://www.galleriasm.com/images/Product/775864181959.jpg', null),
    -- SAJO CANNED NATURAL BAY TOP SHELL 300G · 사조 자연산 골뱅이 300G | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=8801039007860&BrandNo=002&LangCode=EN
    ('49729ad6-33cd-42ff-a284-b6c4bbde25b5', 'Sajo Canned Whelk (300 g)', '사조 자연산 골뱅이캔 300g', '300 g', null, 'Seafood',
     'https://www.galleriasm.com/images/Product/8801039007860.jpg', null),
    -- Squid - Fish Sauce, 700 Millilitre | https://www.pricesmartfoods.com/product/squid-fish-sauce-id-08850620888074
    ('4b04714d-e0d2-4143-9c14-183e0797af05', 'Squid Fish Sauce', '스퀴드 피시소스 700mL', 'EA', null, 'Grocery',
     'https://images.cdn.saveonfoods.com/cell/08850620888074.jpg', null),
    -- CHORIPDONG FROZEN MIDODUCK 198G · 초립동이 미더덕 198G | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=761898233078&BrandNo=002&LangCode=EN
    ('4ce23ce5-0d1e-4f19-b38c-7531ab1c1a83', 'Stalked Sea Squirt 198 g', '초립동 한국산 미더덕 198g', 'PK', null, 'Seafood',
     'https://www.galleriasm.com/images/Product/761898233078.jpg', null),
    -- Huggies - Natural Care Wipes, 56 Each | https://www.pricesmartfoods.com/product/huggies-natural-care-wipes-id-00036000318036
    ('4d9133a4-cf89-4b03-9cf4-0a4cfdc10128', 'Huggies Wipes, Selected Varieties', '하기스 물티슈 일부 품목', 'first 2', null, 'Health',
     'https://images.cdn.saveonfoods.com/cell/00036000318036.jpg', null),
    -- Fans - Classic Shanxi DaoXiao Noodles, 5 Each | https://www.pricesmartfoods.com/product/fans-classic-shanxi-daoxiao-noodles-id-06921555573761
    ('4d9b9e34-3c6b-45e1-8007-80917c769a2b', 'Fan''s Classic Shanxi Daoxiao Noodles', '판스 산시 도삭면 103g 5개입', 'EA', null, 'Grocery',
     'https://images.cdn.saveonfoods.com/cell/06921555573761.jpg', null),
    -- LOTTE MILKIS  PEACH FLAVORED 250ML*6 · 롯데 밀키스 복숭아 250ML*6 | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=809939088505&BrandNo=002&LangCode=EN
    ('4dca7866-434b-4883-8fbf-bf0502b8fe5b', 'Lotte Milkis Original / Melon / Peach 250 ml x 6', '롯데 밀키스 오리지널·멜론·복숭아 250mL×6캔', 'PK', null, 'Beverages',
     'https://www.galleriasm.com/images/Product/809939088505.jpg', null),
    -- CLEMENTINE MANDARIN 2LB · 클레멘타인 만다린 2LB | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=605049428664&BrandNo=002&LangCode=EN
    ('4f0724f7-0936-4275-8f41-c8211ff3fc5e', 'Clementine Mandarin (2 lb)', '클레멘타인 만다린 2LB', '2 lb', null, 'Produce',
     'https://www.galleriasm.com/images/Product/605049428664.jpg', null),
    -- MOIST DIANE - Perfect Extra Damage Repair Treatment, 450 Millilitre | https://www.pricesmartfoods.com/product/moist-diane-perfect-extra-damage-repair-treatment-id-04560119224910
    ('5162f5ae-7068-4bab-b728-eceda7a59e51', 'Moist Diane Perfect Shampoo / Treatment', '모이스트 다이앤 샴푸/트리트먼트', '450ml', null, 'Personal Care',
     'https://images.cdn.saveonfoods.com/cell/04560119224910.jpg', null),
    -- Miyasaka Dashi Miso · 미야사카 다시 미소 · 500 g | existing catalog image
    ('51af04f0-a36a-43e6-a1ef-32cc324f796d', 'Miyasaka Dashi Miso', '미야사카 다시 미소 된장 500g (마이오퍼스 첫 2개 4.99달러)', 'EA', null, 'Dairy',
     'https://images.cdn.saveonfoods.com/cell/00074410278793.jpg', 'a3eb22fe-6d48-49c4-ac87-e8102283dbf2'),
    -- Lobster - Live, Large, 1800 Gram | https://www.pricesmartfoods.com/product/live-large-lobster-id-02190350000008
    ('5341269a-36b3-4151-83b9-cb6a91385837', 'Lobster (Live, Grade, Large)', '활 랍스터 대형', 'lb / 4-6lb each', null, 'Seafood',
     'https://images.cdn.saveonfoods.com/cell/02190350000008.jpg', null),
    -- LOTTE WATERMELON ICE BAR MULTI 75ML*6 · 롯데 수박바 멀티 75ML*6 | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=845502072342&BrandNo=002&LangCode=EN
    ('53bcd2c1-7874-41aa-9f4e-bdefe16f97fe', 'Ice Bar Multi (2 kinds)', '롯데 수박바/상어바 멀티', '6p', null, 'Grocery',
     'https://www.galleriasm.com/images/Product/845502072342.JPG', null),
    -- CROWN CARAMEL PEANUT SNACK 72G · 크라운 카라멜콘 땅콩 72G | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=8801111610858&BrandNo=002&LangCode=EN
    ('5420d2ae-f927-410a-af0c-b2e41fa87b6a', 'Crown Caramelcorns Peanuts Snack (72 g)', '크라운 카라멜콘 땅콩 72g', '72 g', null, 'Snacks',
     'https://www.galleriasm.com/images/Product/8801111610858.jpg', null),
    -- SUNRISE FRESH SMOOTH TOFU 700G · SUNRISE 후레쉬 두부 700G | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=057864000721&BrandNo=002&LangCode=EN
    ('55ec4d3b-df80-4e7a-a10b-8867262b7eb4', 'Sunrise Smooth Fresh Tofu', '선라이즈 부드러운 생두부 700g', 'EA', null, 'Dairy',
     'https://www.galleriasm.com/images/Product/057864000721.jpg', null),
    -- Fisherman Brothers Roasted Seaweed (20 x 5 g) · 即食海苔 · 20X5g | existing catalog image
    ('56cdb34b-6157-465d-a37f-b5093f535eda', 'Fisherman Brothers Seasoned Seaweed Snack (20 x 5 g)', '어부형제 도시락김', '20 x 5 g', null, 'Snacks',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261003-round2-1/065a6f8a-9100-4672-905e-c1f6bd15fced.jpg', '065a6f8a-9100-4672-905e-c1f6bd15fced'),
    -- Chapagetti Multipack · 농심 짜파게티 멀티팩 127g X 4 · 2for | existing catalog image
    ('5731d219-5608-4d2e-9cd9-3a8b845ca791', 'Nongshim Chapagetti Multipack (4 x 127 g)', '농심 짜파게티 멀티팩 127g X 4', '4 x 127 g', null, 'Noodles',
     'https://hannamsm.com/cms-assets/img/item_image/grocery/031146022960.jpg', 'f979e64a-8449-433e-8fac-803966817514'),
    -- Schneiders - Original Smokies, 900 Gram | https://www.pricesmartfoods.com/product/schneiders-original-smokies-id-00063100240110
    ('57bfd800-d35d-4453-98a0-4c8b32be61d3', 'Schneiders Smokies Selected Varieties', '슈나이더스 스모키 소시지', '900g', null, 'Meat',
     'https://images.cdn.saveonfoods.com/cell/00063100240110.jpg', null),
    -- Otsuka - Pocari Sweat Ion Supply Drink, 340 mL, 6 Each | https://www.pricesmartfoods.com/product/pocari-sweat-ion-supply-drink-id-04716426850414
    ('5830fa88-974d-4550-aaae-1caa745612a3', 'Pocari Sweat Ion Supply Drink', '포카리스웨트 이온음료 6개입 340mL (마이오퍼스 첫 2개 4.49달러)', 'EA', null, 'Grocery',
     'https://images.cdn.saveonfoods.com/cell/04716426850414.jpg', null),
    -- Pampers - Cruisers Diapers 360 S4 Huge, 108 Each | https://www.pricesmartfoods.com/product/pampers-cruisers-diapers-360-s4-huge-id-00030772046050
    ('59262299-ad91-40f5-9acf-0d56dbeda107', 'Pampers Swaddlers, Swaddlers 360 or Cruisers 360 huge pack diapers', '팸퍼스 기저귀 대용량팩', 'selected', null, 'Baby',
     'https://images.cdn.saveonfoods.com/cell/00030772046050.jpg', null),
    -- Frozen White Shrimp Meat 31/40 · 急冻去壳白虾仁 380g · ea | existing catalog image
    ('5aebdf4d-cc2a-45e1-b4f8-9338357672d7', 'Frozen White Shrimp Meat 31/40', '냉동 흰새우살', '380 g', null, 'Seafood',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/onsale-20260927/887d71ce-5b3d-4d56-9674-d16c6f0da6bf.webp', '887d71ce-5b3d-4d56-9674-d16c6f0da6bf'),
    -- ORGANIC BLACK OYSTER MUSHROOMS 150G · 유기농 엔바이로 느타리 버섯 150G | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=814888009075&BrandNo=002&LangCode=EN
    ('5bebdf2c-addc-422c-ab7d-9757ae957d10', 'Organic Black Oyster Mushroom', '유기농 흑느타리버섯', '2 for', null, 'Produce',
     'https://www.galleriasm.com/images/Product/814888009075.jpg', null),
    -- ORION - Squid peanut ball snack, 7 Each | https://www.pricesmartfoods.com/product/orion-squid-peanut-ball-snack-id-08801117984410
    ('5dbf9b97-41b4-4969-b5eb-4f69aed81e29', 'Orion Squid Peanut Balls Snack Box 98 g x 7', '오리온 오징어땅콩 스낵박스 98g×7개', 'BOX', null, 'Snacks',
     'https://images.cdn.saveonfoods.com/cell/08801117984410.jpg', null),
    -- Jamieson - Magnesium Bisglycinate, Value Size, 130 Each | https://www.pricesmartfoods.com/product/jamieson-magnesium-bisglycinate-id-00064642102584
    ('5de66033-3c4e-43df-9f23-12d2f80fa4cb', 'Jamieson magnesium ultra strength or magnesium bisglycinate', '자미에슨 마그네슘', 'selected', null, 'Health',
     'https://images.cdn.saveonfoods.com/cell/00064642102584.jpg', null),
    -- BOTAN MUSENMAI 15LB · 보탄 쌀 15LB | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=061414703581&BrandNo=002&LangCode=EN
    ('5ef534c0-67bd-4598-84a2-c04dca4a6f94', 'Botan Musenmai Rice (Canada) 15 lb', '보탄 무세미쌀 15파운드 (회원 전용 가격 표기 포함)', 'BAG', null, 'Grocery',
     'https://www.galleriasm.com/images/Product/061414703581.JPG', null),
    -- Sliced Snakehead Fish (Frozen) · 냉동 가물치 필렛 · 250g | existing catalog image
    ('5f1d91df-8bd2-40aa-9e90-a25d327315ba', 'Sliced Snakehead Fish Fillet (Frozen)', '냉동 가물치 슬라이스 250g', 'EA', null, 'Seafood',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261008-round3-7/9ec5ce7d-4a8d-49fc-9afc-b28887483c1d.jpg', '9ec5ce7d-4a8d-49fc-9afc-b28887483c1d'),
    -- MELONA - Non Dairy Dessert Bar Mango, 560 Millilitre | https://www.pricesmartfoods.com/product/melona-non-dairy-dessert-bar-mango-id-08801104944281
    ('61e4a7b5-88d4-432f-963e-e64096e10208', 'Melona Non Dairy Dessert Bar Mango', '멜로나 비유제품 망고 아이스바 8개입 70mL', 'EA', null, 'Frozen Food',
     'https://images.cdn.saveonfoods.com/cell/08801104944281.jpg', null),
    -- PALDO CHEESE RAMYUN  MULTI 111G*4 · 팔도 치즈라면 멀티 111G*4 | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=648436100941&BrandNo=002&LangCode=EN
    ('6395c33a-5c53-484c-835f-280571d47f78', 'Paldo Cheese Ramen 111 g x 4', '팔도 치즈라면 111g×4개', 'PK', null, 'Grocery',
     'https://www.galleriasm.com/images/Product/648436100941.jpg', null),
    -- SEMPIO NATURALLY BREWED SOY SAUCE 501 1.7L · 샘표 양조간장 501 1.7L | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=8801005140485&BrandNo=002&LangCode=EN
    ('63bdc0c6-cec5-4b3f-af24-0945fec247b8', 'Sempio Soy Sauce 501 (1.7 l)', '샘표 양조간장 501 1.7L', '1.7 L', null, 'Sauces & Condiments',
     'https://www.galleriasm.com/images/Product/8801005140485.jpg', null),
    -- CJO Brewing Vinegar · 청정원 양조식초 · 1.8 L | existing catalog image
    ('63dc4d81-b2a7-4884-a828-0ea54979b50d', 'Chung Jung One Vinegar (1.8 l)', '청정원 양조식초 1.8L', '1.8 L', null, 'Sauces & Condiments',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261003-round2-2/680526fb-ebb0-456f-9e23-11979f107a44.jpg', '680526fb-ebb0-456f-9e23-11979f107a44'),
    -- Myungjin - Both Hand Rubber Gloves - L, 1 Each | https://www.pricesmartfoods.com/product/myungjin-both-hand-rubber-gloves-l-id-08802739475430
    ('6487dc90-a975-4812-aac4-b2bf993d8455', 'MyungJin Hand Rubber Gloves', '명진 고무장갑 한 켤레', '2 FOR', null, 'Household',
     'https://images.cdn.saveonfoods.com/cell/08802739475430.jpg', null),
    -- CHUNGJUNGONE PREMIUM SEAFOOD & OYSTER SAUCE 260G · 청정원 프리미엄 굴소스 260G | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=8801052727745&BrandNo=002&LangCode=EN
    ('656fcc23-5021-46e8-b419-9e05e4954a5e', 'Chungjungone Oyster Sauce (260 g)', '청정원 프리미엄 굴소스 260g', '260 g', null, 'Sauces & Condiments',
     'https://www.galleriasm.com/images/Product/8801052727745.jpg', null),
    -- Want Want - Milk Drink, 6 Each | https://www.pricesmartfoods.com/product/want-want-milk-drink-id-00686352809081
    ('65933d3b-3a69-43c7-9437-03c19e6ed451', 'Want Want Milk Drink', '왕왕 우유 음료', '245ml x 6 / member price', null, 'Beverages',
     'https://images.cdn.saveonfoods.com/cell/00686352809081.jpg', null),
    -- HAIDILAO SPICY MALAXIANGGUO SAUCE FOR STIR-FRY 220G · 하이디라오 마라샹궈 소스 220G | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=871595001273&BrandNo=002&LangCode=EN
    ('68559162-07b4-4f99-84c1-9132cb6902f0', 'HaiDiLao Spicy Stir Fry Sauce', '하이디라오 매운 볶음소스 220g', 'EA', null, 'Grocery',
     'https://www.galleriasm.com/images/Product/871595001273.jpg', null),
    -- Roma Tomatoes · 로마 토마토 · lb | existing catalog image
    ('688838d9-994e-4586-a843-512cc91d01fa', 'Roma or cluster tomatoes', '로마/송이 토마토', 'lb', null, 'Produce',
     'https://images.cdn.saveonfoods.com/cell/4087.jpg', '88492d06-8a01-4f3a-bcea-5309b3e1fe94'),
    -- LOTTE CUSTARD CAKE MATCHA & STRAWBERRY 288G · 롯데 카스타드 말차&딸기 288G | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=8802259032267&BrandNo=002&LangCode=EN
    ('696378a5-edd9-4f59-ab05-aabc856c39fe', 'Lotte Matcha Strawberry Custard Cake/Matcha Strawberry Pie', '롯데 말차 딸기 커스터드 케이크/파이', '288g/444g', null, 'Snack',
     'https://www.galleriasm.com/images/Product/8802259032267.jpg', null),
    -- DONGSUH MAXIM MOCHA GOLD COFFEE MIX 1.2KG · 동서 맥심 모카골드 커피믹스 100T 1.2KG | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=8801037019667&BrandNo=002&LangCode=EN
    ('6a44e719-2748-4bd7-9883-3daa092b4aba', 'Maxim Mocha Gold Mild Coffee Mix (100 ct)', '동서 맥심 모카골드', '100 ct', null, 'Beverages',
     'https://www.galleriasm.com/images/Product/8801037019667.jpg', null),
    -- CROWN CHU RROT 174G · 크라운 츄러스 174G | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=8801111916523&BrandNo=002&LangCode=EN
    ('6a61ec6e-1a4a-448c-a6b1-a1ad6369332e', 'CRW Churros', '크라운 츄러스 174g', '2 FOR', null, 'Grocery',
     'https://www.galleriasm.com/images/Product/8801111916523.jpg', null),
    -- NISSIN - Cup Noodles - Crab Flavour, 69 Gram | https://www.pricesmartfoods.com/product/nissin-cup-noodles-crab-flavour-id-04897878100293
    ('6b0421ef-9d50-43dd-93d9-5074493d3834', 'Nissin Cup Noodles Crab', '닛신 게맛 컵라면 69g', '2 FOR', null, 'Grocery',
     'https://images.cdn.saveonfoods.com/cell/04897878100293.jpg', null),
    -- Peaches - Extra Fancy White, Fresh, 300 Gram | https://www.pricesmartfoods.com/product/fresh-extra-fancy-white-peaches-id-2974
    ('6b930b37-e546-4883-92a0-1e6ab73ea3ad', 'White Peach/Nectarine', '백도/천도 선물용', '4LB', null, 'Produce',
     'https://images.cdn.saveonfoods.com/cell/2974.jpg', null),
    -- MOIST DIANE - Perfect Extra Damage Repair Treatment, 450 Millilitre | https://www.pricesmartfoods.com/product/moist-diane-perfect-extra-damage-repair-treatment-id-04560119224910
    ('6bd2cbdd-6b2f-48d6-9034-24051c6aa3cb', 'Moist Diane Extra Shampoo / Treatment', '모이스트 다이앤 샴푸 또는 트리트먼트', '450 ml', null, 'Personal Care',
     'https://images.cdn.saveonfoods.com/cell/04560119224910.jpg', null),
    -- Spinach · 시금치 · 2 for | existing catalog image
    ('6d9d5000-4cc6-496a-8bd8-b890afc8a9ff', 'Loose Spinach', '시금치', 'LB', null, 'Produce',
     'https://hannamsm.com/cms-assets/img/item_image/vegi/7511.jpg', 'fdb009ed-9958-4e92-8129-adfdec7a7223'),
    -- Crispy Seaweed Roll · 아씨 김말이튀김 오리지널 500g · PK | existing catalog image
    ('704a647e-edfd-434b-8c74-1098a96fd659', 'Assi Crispy Seaweed Rolls (500 g)', '아씨 김말이튀김', '500 g', null, 'Prepared Foods',
     'https://hannamsm.com/cms-assets/img/item_image/grocery/081652207689.jpg', '5180837e-5170-4d31-931c-d3e3a362d9f2'),
    -- SJ Tuna Extract · 사조 참치액 · 900 ml / ea | existing catalog image
    ('71b056ce-a26e-4082-800c-17750c3fd2c3', 'Sajo Tuna Extract 900 ml', '사조 참치액 900mL', 'EA', null, 'Grocery',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261008-round3-3/5470e97e-738a-4d69-bfd4-5a00d22067ba.jpg', '5470e97e-738a-4d69-bfd4-5a00d22067ba'),
    -- Frozen - Roasted Eel, 7 Ounce | https://www.pricesmartfoods.com/product/frozen-roasted-eel-id-00629317000017
    ('71c50692-6d91-43aa-a4cc-0c77e5109c2a', 'Frozen Roasted Eel (Anago)', '냉동 장어구이', '7oz', null, 'Seafood',
     'https://images.cdn.saveonfoods.com/cell/00629317000017.jpg', null),
    -- Savoury Choice - Beef Chuck Sliced Rolled, 350 Gram | https://www.pricesmartfoods.com/product/savoury-choice-beef-chuck-sliced-rolled-id-00690085442972
    ('72458d3d-9375-4544-8299-31ba08d1a85f', 'Savoury Choice Frozen Beef Chuck Rolled Slice', '세이버리 초이스 냉동 소목심 롤 슬라이스', 'EA', null, 'Meat',
     'https://images.cdn.saveonfoods.com/cell/00690085442972.jpg', null),
    -- SWEET POTATOES 10LB 10LB · 고구마 10LB 10LB | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=7816&BrandNo=002&LangCode=EN
    ('7288b1af-87bc-4915-af2c-fb533873c5a1', 'Sweet Potatoes 10 lb Box', '고구마 10파운드 박스 (금요일 입고)', 'BOX', null, 'Produce',
     'https://www.galleriasm.com/images/Product/7816.jpg', null),
    -- S&B Golden Curry (220 g) · 220 g | existing catalog image
    ('73023d0c-3f40-4369-a67b-c06b9d3622c8', 'S&B Golden Curry Sauce Mix', '에스앤비 골든 카레 소스 믹스', '220 g', null, 'Grocery',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261003-round2-1/bc665b45-e843-40f6-81a7-86b8451e1c09.jpg', 'bc665b45-e843-40f6-81a7-86b8451e1c09'),
    -- AVOCADO BAG 1EA*5 · 아보카도 망 1EA*5 | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=070740414481&BrandNo=002&LangCode=EN
    ('7333a7c3-68ce-4643-8e5e-00c430bc2538', 'AVOCADO BAG', '아보카도 봉지', 'BAG', null, 'Produce',
     'https://www.galleriasm.com/images/Product/070740414481.jpg', null),
    -- Lobster - Live, Large, 1800 Gram | https://www.pricesmartfoods.com/product/live-large-lobster-id-02190350000008
    ('74c96f7d-1434-4b97-9658-0e199effca54', 'Lobster (Live, A Grade, Large)', '龍蝦 (游水, A級, 大)', 'lb', null, 'Seafood',
     'https://images.cdn.saveonfoods.com/cell/02190350000008.jpg', null),
    -- Itoen Tea Drink · 이토엔 차 음료 · 2 for / 500ml | existing catalog image
    ('74dada00-1564-4064-a114-5158ec6cb479', 'Itoen Tea Drink', '이토엔 차 음료', '500 ml', null, 'Beverage',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261003-round2-1/03f1d230-651b-4eb2-bb2a-dd741769deef.jpg', '03f1d230-651b-4eb2-bb2a-dd741769deef'),
    -- Lotte - Milkis, 250 mL Can, Banana Flavour, 6 Each | https://www.pricesmartfoods.com/product/lotte-milkis-banana-id-00809939073662
    ('76943dca-c3da-4606-bcfe-3f766208fb9c', 'Lotte Milkis Drink - 4 Flavours', '롯데 밀키스 4종', '250 ml x6', null, 'Beverage',
     'https://images.cdn.saveonfoods.com/cell/00809939073662.jpg', null),
    -- Family Tree Farms - Donut White Peaches, 1lb, 454 Gram | https://www.pricesmartfoods.com/product/peaches-donut-white-peaches-clamshell-id-00813187010096
    ('76ec853c-f3ac-43a4-8422-a11cc6134177', 'Donut White Peach Clamshell', '도넛 백도 복숭아 팩', '1 lb', null, 'Produce',
     'https://images.cdn.saveonfoods.com/cell/00813187010096.jpg', null),
    -- COCA COLA CLASSIC 2L · 코카콜라 클래식 2L | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=06742708&BrandNo=002&LangCode=EN
    ('77109fe9-7af8-4dae-81b7-be786596b3fc', 'Coca Cola)Classic/Zero/Sprite', '코카콜라)클래식/제로/스프라이트 2L', 'ea', null, 'Beverages',
     'https://www.galleriasm.com/images/Product/06742708.jpg', null),
    -- ALLFIT KONJAC JELLY PEACH 150G · 올핏 곤약 젤리 복숭아맛 150G | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=8357470002518&BrandNo=002&LangCode=EN
    ('77bac9e4-0c43-4a63-ac5b-2528ae51be95', 'Allfit Konjac jelly pouch', '올핏 곤약 젤리 파우치', '150 g', null, 'Snacks',
     'https://www.galleriasm.com/images/Product/8357470002518.jpg', null),
    -- Ocean Ria Fried Fish Ball | https://www.pricesmartfoods.com/product/ocean-ria-fried-fish-ball-00890265100436
    ('7a1e74fc-7ff3-4906-b767-ba9e418acde8', 'Ocean Ria White / Fried Fish Ball', '흰 어묵 또는 튀김 어묵볼', 'lb', null, 'Seafood',
     'https://images.cdn.saveonfoods.com/cell/00890265100436.jpg', null),
    -- Korean Melon · 한국산 참외 · 10 lb box | existing catalog image
    ('7a83a625-1914-4d1f-8351-f68fb1146fa0', 'Golden Korean Melon 10 lb', '황금싸라기 참외 10파운드 박스 (금요일 입고)', 'BOX', null, 'Produce',
     'https://hannamsm.com/cms-assets/img/item_image/vegi/80012.png', '17781b47-3cd3-4a4f-b913-ecdf73fb7426'),
    -- CHUNGJUNGONE CLASSIC PORK CUTLET SAUCE 400G · 청정원 클래식 돈카츠소스 400G | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=8801052733104&BrandNo=002&LangCode=EN
    ('7bda558f-365f-41a7-b919-4b84bb86491f', 'Chung Jung One Classic Tonkatsu Sauce (400 g)', '청정원 클래식 돈카츠소스 400g', '400 g', null, 'Sauces & Condiments',
     'https://www.galleriasm.com/images/Product/8801052733104.jpg', null),
    -- CRW Sando · 크라운 산도 · 323 g / 2 kinds | existing catalog image
    ('7cf6037d-752b-45b2-b1e0-43812df03055', 'CRW Sando', '크라운 산도 323g(2종)', 'EA', null, 'Grocery',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261008-round3-2/0ba8882c-8ad7-407d-a6fc-f259de7b2831.jpg', '0ba8882c-8ad7-407d-a6fc-f259de7b2831'),
    -- OceanRia Cuttlefish Ball | https://www.qlfoods.com/oceanria
    ('7d4312a9-1c42-4c17-8c39-efc2fcaef161', 'Ocean Ria Cuttlefish Ball', '오션리아 갑오징어볼', 'lb', null, 'Seafood',
     'https://static.wixstatic.com/media/9e5167_5d531a15083a4cdd8978de0c6a7aaf98~mv2_d_3543_3543_s_4_2.jpg/v1/fit/w_500,h_500,q_85/file.jpg', null),
    -- Roasted Pork · 로스트 포크 · lb | existing catalog image
    ('7d7c2daf-b217-486f-b848-04ce1c769729', 'Roasted Pork', '광둥식 로스트 포크', 'LB', null, 'Deli',
     'https://images.cdn.saveonfoods.com/cell/00265090000006.jpg', '45a4bed2-c5b7-4974-9c78-6805a08b80a4'),
    -- Savoury Choice Frozen Pork Shoulder Blade Rolled Slice · 세이버리 초이스 냉동 돼지 목전지 롤 슬라이스 · 350g | existing catalog image
    ('7db7f640-1df2-4ea6-bfa1-7a94dad7685e', 'Savoury Choice Frozen Pork Shoulder Blade Rolled Slice', '熟肥SW猪前花肉卷片', 'ea', null, 'Produce',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261008-round3-4/afae4539-ba0b-46d9-ad61-95f808a84a2e.jpg', 'afae4539-ba0b-46d9-ad61-95f808a84a2e'),
    -- SmartChoice Frozen Sea Bass Seasoned · 스마트초이스 냉동 양념 농어 · 400g | existing catalog image
    ('7e87df9e-3f08-40d5-bbcf-5e8a6700d95d', 'Seasoned Seabass (Frozen)', '냉동 양념 농어', '400 g', null, 'Seafood',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261008-round3-4/b3afaff9-dc09-4495-bb1b-c69f32708b31.jpg', 'b3afaff9-dc09-4495-bb1b-c69f32708b31'),
    -- Otafuku Okonomiyaki Set 2P · 오코노미야키 세트 · 120g | existing catalog image
    ('8123a6c0-4b29-4d20-bd60-e7dcfb1f9099', 'Otafuku Okonomiyaki Set 2pc', '오타후쿠 오코노미야키 세트 2개입 120g', 'EA', null, 'Grocery',
     'https://images.cdn.saveonfoods.com/cell/04950612491061.jpg', '43c21458-4468-4daa-be8b-6a3673a0afdf'),
    -- AXE - Deodorant Body Spray - Ice Chill, 113 Gram | https://www.pricesmartfoods.com/product/axe-deodorant-body-spray-ice-chill-id-00079400457509
    ('813c6c38-36cc-4f0d-bcac-e8eabdd1c745', 'AXE body spray, deodorant or body wash', '액스 바디스프레이/데오도란트/바디워시', 'selected', null, 'Personal Care',
     'https://images.cdn.saveonfoods.com/cell/00079400457509.jpg', null),
    -- HAEPYO SUNCHANG GUNG DOENJANG SOYBEAN PASTE 3KG · 해표 순창궁 발아콩 재래식된장 3KG | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=8801075011517&BrandNo=002&LangCode=EN
    ('8156fc8e-7e28-41a1-bf60-b892675f87b5', 'Haepyo Soy Bean Paste (3 kg)', '해표 순창 재래식 된장 3kg', '3 kg', null, 'Sauces & Condiments',
     'https://www.galleriasm.com/images/Product/8801075011517.jpg', null),
    -- B.C. Gala Apples · loose fruit of the same BC cultivar | https://www.ralphsproduce.ca/apples
    ('81a6059d-31b3-4c77-be60-c0a4073f120b', 'Ralph’s Gala Apple', '랄프스BC 갈라사과', 'LB', null, 'Produce',
     'https://images.cdn.saveonfoods.com/cell/4135.jpg', '39905dd8-0883-4bc6-a3b2-d567548cda32'),
    -- Sashimi Combo A · 사시미 콤보 A · 9pc | existing catalog image
    ('85b0f649-0836-41d2-a828-2c90f10b1b92', 'Sashimi Combo A', '모둠 사시미 A 9개', 'PKG', null, 'Deli',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261003-catalog-3/744234eb-2046-499e-847a-35dfcc118563.jpg', '744234eb-2046-499e-847a-35dfcc118563'),
    -- CJ Hetbahn Cooked Rice · CJ 햇반 · 2 for / 210g x 12 | existing catalog image
    ('86494fd4-a884-4604-a80f-4005286a2fb8', 'CJ Hetbahn Instant Cooked Rice (12 x 210 g)', 'CJ 햇반 210g X 12', '12 x 210 g', null, 'Ready Meals',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261008-round3-7/d914bb4b-c1f7-4975-9e15-3f02a12ba6fe.jpg', 'd914bb4b-c1f7-4975-9e15-3f02a12ba6fe'),
    -- NONGSHIM ANSUNGTANGMYUN MULTI 125G*4 · 농심 안성탕면 멀티 125G*4 | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=031146023202&BrandNo=002&LangCode=EN
    ('871d0596-cc50-4431-8c1b-2c8ca5ef5c82', 'Ramyun Multipack(3kinds)', '농심 안성탕면/너구리/신라면 멀티', '2for', null, 'Grocery',
     'https://www.galleriasm.com/images/Product/031146023202.JPG', null),
    -- Wan Ja Shan Vintage Soy Sauce · 완자샨 빈티지 간장 · 1 L | existing catalog image
    ('877b7182-0675-483e-83d0-2f288ec829f7', 'Wan Ja Shan Vintage Soy Sauce', '완자산 양조 간장 1L', 'EA', null, 'Grocery',
     'https://images.cdn.saveonfoods.com/cell/00074261041232.jpg', '66b21cd2-3eee-4e50-9f48-84fbf0d4ebba'),
    -- KOREAN SPINACH 1PK · 한국산 포항초 1PK | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=221685&BrandNo=002&LangCode=EN
    ('87d3519b-ea39-4ff9-adab-0b9ffaeb3431', 'Korean Spinach', '포항초 시금치', 'lb', null, 'Produce',
     'https://www.galleriasm.com/images/Product/221685.jpg', null),
    -- HAEPYO WHEAT NOODLES THIN ROUND 3KG · 해표 부드럽고 쫄깃한국수 소면 3KG | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=8801039913161&BrandNo=002&LangCode=EN
    ('887e7b37-2179-4968-a7e6-ebd0d7b54471', 'Haepyo Soft and Chewy Thin Noodles (3 kg)', '해표 부드럽고 쫄깃한 국수 소면 3kg', '3 kg', null, 'Noodles',
     'https://www.galleriasm.com/images/Product/8801039913161.jpg', null),
    -- I-Mei - Panda Ice Cream Bar, 300 Gram | https://www.pricesmartfoods.com/product/imei-panda-ice-cream-bar-id-04710126187580
    ('89c62472-a03e-4393-a8c0-354910a6d7a2', 'I-Mei Panda Ice Cream Bar', '이메이 판다 아이스크림바 300g', 'EA', null, 'Frozen Food',
     'https://images.cdn.saveonfoods.com/cell/04710126187580.jpg', null),
    -- MIRYANG NH RICE PUNCH 2L · 밀양산동농협 해담드리 식혜 2L | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=8803636113920&BrandNo=002&LangCode=EN
    ('8e185dc5-912e-40c2-b566-e4e93e64a3b2', 'Rice Punch/Pear Drink', '농협 해담드리 식혜 2L/생배 1.5L', 'EA', null, 'Beverages',
     'https://www.galleriasm.com/images/Product/8803636113920.jpg', null),
    -- HAITAI - Honey Butter Chips, 60 Gram | https://www.pricesmartfoods.com/product/haitai-honey-butter-chips-id-08801019606540
    ('90c48756-1081-4b74-b62c-8569a295ad0b', 'HT HONEY BUTTER CHIP', '해태 허니버터칩(3종)', '3 FOR', null, 'Grocery',
     'https://images.cdn.saveonfoods.com/cell/08801019606540.jpg', null),
    -- Ensure RS High Protein Vanilla · 엔슈어 RS 고단백 바닐라 · 6x235 ml | existing catalog image
    ('91eb23eb-ad15-40ab-ad73-aa0445d49dfe', 'Ensure High Protein Vanilla', '엔슈어 고단백 바닐라 영양음료 235mL 6개입', 'EA', null, 'Health',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261008-round3-4/874e442d-1a0b-4e1d-bf18-5d31f4c39e48.jpg', '874e442d-1a0b-4e1d-bf18-5d31f4c39e48'),
    -- Chicken Leg Meat (Value Pack) (Fresh, Boneless, Skinless) · 생 닭다리살 · lb | existing catalog image
    ('9219d9f0-1b53-45d6-ae94-7e7807d9fe1e', 'Chicken Leg Meat Value Pack (Fresh, Skinless, Boneless)', '신선 뼈 없는 닭다리살', 'lb', null, 'Meat',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261008-round3-4/7ab3e017-e32f-4776-aec9-6d3e5a7254a7.jpg', '7ab3e017-e32f-4776-aec9-6d3e5a7254a7'),
    -- W Marinated KOR BBQ Sauce (840 g) · 840 g | existing catalog image
    ('938ce276-2323-4322-8c21-a72dafaed332', 'W Marinated KOR BBQ Sauce', '왕 한국식 바비큐 양념소스', '840 g / 2 kinds', null, 'Grocery',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/verified-sale/20261009040000/df4ff2e8-ff63-403b-aec8-5077863de998.webp', 'df4ff2e8-ff63-403b-aec8-5077863de998'),
    -- Seara - Frozen Chicken Wingettes 4.4LB, 2 Kilogram | https://www.pricesmartfoods.com/product/seara-frozen-chicken-wingettes-44lb-id-07894904248834
    ('93b6e3a2-253d-4ccf-891b-99ba5ca4c27b', 'IQF Chicken Wingette (4.4 lb)', '單凍雞中翼(兩公斤裝) 2kg', 'ea', null, 'Produce',
     'https://images.cdn.saveonfoods.com/cell/07894904248834.jpg', null),
    -- Gia - Rice - Fancy Jasmine, 40 Pound | https://www.pricesmartfoods.com/product/gia-rice-fancy-jasmine-id-00183837000242
    ('9584e740-8891-43b8-839b-dc214443385e', 'Gia Jasmine Rice', '지아 자스민쌀 40파운드', 'EA', null, 'Grocery',
     'https://images.cdn.saveonfoods.com/cell/00183837000242.jpg', null),
    -- Chinese Yam - Peeled, 454 Gram | https://www.pricesmartfoods.com/product/peeled-chinese-yam-id-00628942183706
    ('959950ab-5d75-4c6d-a538-4adb54ac5f8a', 'Yam Chinese Peeled', '껍질 벗긴 중국 참마 454g', 'EA', null, 'Produce',
     'https://images.cdn.saveonfoods.com/cell/00628942183706.jpg', null),
    -- HaiDiLao - Peanuts Sesame Dipping Sauce, 100 Gram | https://www.pricesmartfoods.com/product/haidilao-peanuts-sesame-dipping-sauce-id-06976760270059
    ('961bc78b-c375-4942-83e0-e548d297194d', 'HaiDiLao Peanut Sesame Dipping Sauce', '하이디라오 땅콩 참깨 디핑소스 100g', 'EA', null, 'Grocery',
     'https://images.cdn.saveonfoods.com/cell/06976760270059.jpg', null),
    -- Zespri Green/Gold Kiwi · 제스프리 그린/골드 키위 · 1.8lb | existing catalog image
    ('97b7d7cf-215d-46f5-a1cd-b338996b91a8', 'Zespri NZ Gold & Green Kiwi (Export for Japan)', '제스프리 뉴질랜드 골드 앤 그린 키위', '1.8 lb', null, 'Produce',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261003-round2-2/fff7a505-8d6a-4b65-8933-9318afd8f4a6.jpg', 'fff7a505-8d6a-4b65-8933-9318afd8f4a6'),
    -- Frozen - Roasted Eel, 7 Ounce | https://www.pricesmartfoods.com/product/frozen-roasted-eel-id-00629317000017
    ('97de8300-98ea-4b62-804d-2681269399ac', 'Frozen Roasted Eel (Anago)', '急凍烤鰻(七支土)7oz', 'ea', null, 'Seafood',
     'https://images.cdn.saveonfoods.com/cell/00629317000017.jpg', null),
    -- Sponge Towels - Ultra Pro 3 Double Rolls, 3 Each | https://www.pricesmartfoods.com/product/sponge-towels-ultra-pro-3-double-rolls-id-00061328533519
    ('9a0f4456-fd92-4b85-96d9-b89396750a45', 'Sponge Towels Ultra Paper Towels 3=6 Rolls', '스펀지타월 울트라 키친타월 3롤 6롤 상당', 'PKG', null, 'Household',
     'https://images.cdn.saveonfoods.com/cell/00061328533519.jpg', null),
    -- SANGRIA RAMUNE GRAPE 500ML · 산가리아 포도맛 라무네 500ML | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=4902179014290&BrandNo=002&LangCode=EN
    ('9b2b7fbd-c07a-4ec3-8fd7-434bc5ee8ddb', 'Sangaria Ramune', '산가리아 라무네', '2 for / 500 ml / 3 kinds', null, 'Beverage',
     'https://www.galleriasm.com/images/Product/4902179014290.jpg', null),
    -- White/Red Pomelo · 화이트/레드 포멜로 · EA | existing catalog image
    ('9dbe7fd5-7531-4713-8806-277c060323ec', 'White Pomelo / Red Pomelo', '흰 포멜로·붉은 포멜로', '2 FOR', null, 'Produce',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261003-round2-1/789fdaaf-54b9-469c-a1a0-75d1b9e43979.jpg', '789fdaaf-54b9-469c-a1a0-75d1b9e43979'),
    -- SAMYANG HOT CHICKEN FLAVOR TOPOKKI CUP 185G · 삼양 불닭떡볶이 큰컵 185G | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=8801073910270&BrandNo=002&LangCode=EN
    ('a0674761-d2f1-432a-b19d-94e39c3b67b2', 'Samyang Buldak Tteokbokki', '삼양 불닭떡볶이', 'pack', null, 'Noodle',
     'https://www.galleriasm.com/images/Product/8801073910270.jpg', null),
    -- HEIWA - Pure Sesame Oil, 1.65 Litre | https://www.pricesmartfoods.com/product/heiwa-pure-sesame-oil-id-00871392001674
    ('a1281095-8917-442d-8e7b-5ed56ff938ff', 'Heiwa Pure Sesame Oil', '헤이와 순참기름 1.65L', 'EA', null, 'Grocery',
     'https://images.cdn.saveonfoods.com/cell/00871392001674.jpg', null),
    -- Centrum - Multigummies Women Cherry/Berry/Orange, 130 Each | https://www.pricesmartfoods.com/product/centrum-multigummies-women-cherryberryorange-id-00062107090858
    ('a2ca5a46-4f67-45ad-a9b7-c24a54d309ec', 'Centrum Men or Women Multigummies', '센트룸 남성/여성 멀티구미', '130 ct', null, 'Health',
     'https://images.cdn.saveonfoods.com/cell/00062107090858.jpg', null),
    -- HAITAI - Honey Butter Chips, 60 Gram | https://www.pricesmartfoods.com/product/haitai-honey-butter-chips-id-08801019606540
    ('a56ee1a8-4a0f-4afa-812e-efcde24c3191', 'Haitai Honey Butter Chip', '해태 허니버터칩 60g (낱개 $2)', '2 FOR', null, 'Grocery',
     'https://images.cdn.saveonfoods.com/cell/08801019606540.jpg', null),
    -- Three Crabs Fish Sauce · 쓰리크랩 피쉬소스 · 682 ml | existing catalog image
    ('a6aee196-fa90-4c9f-932a-6f1dddf0460b', 'Three Crabs Fish Sauce (682 ml)', '삼게 피쉬소스', '682 ml', null, 'Sauces & Condiments',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261003-round2-1/a81a7a2b-4146-4acc-8963-8d6a13d06c43.jpg', 'a81a7a2b-4146-4acc-8963-8d6a13d06c43'),
    -- OTG Jin Ramyun · 오뚜기 진라면 · 2 for / 120 g x 4 / 2 kinds | existing catalog image
    ('a71dff9a-f930-4259-8d19-6e8b8aa62ee3', 'OTG Jin Ramyun', '오뚜기 진라면 멀티팩 2종', '120 g x 4 / 2 kinds / 2 FOR', null, 'Noodles',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261008-round3-3/34341048-d253-4d77-a4fb-4044c7098d62.jpg', '34341048-d253-4d77-a4fb-4044c7098d62'),
    -- Lamb Shoulder - Roll (Frozen, Boneless) · 羔羊肉卷 (冷凍, 無骨) · lb | existing catalog image
    ('a731b050-66fb-46ae-9918-0ae67d96677c', 'Korean Style Lamb Shoulder Roll (Frozen, Boneless)', '냉동 양 어깨살 롤', 'lb', null, 'Meat',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261008-round3-7/d9f92bff-281d-4a8d-9483-cbb6f52650d0.jpg', 'd9f92bff-281d-4a8d-9483-cbb6f52650d0'),
    -- Mi Sedaap Mi Goreng Fried Noodle · 미세답 미고렝 볶음면 · 90 g | existing catalog image
    ('a75a1d3e-bdd5-4c3a-9832-adbb08c87716', 'Mi Sedaap Goreng Fried Noodle', '미쓰다압 미고랭 볶음라면 90g', '5 FOR', null, 'Grocery',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261003-round2-1/da46e910-b638-499a-b574-9493d08385f6.jpg', 'da46e910-b638-499a-b574-9493d08385f6'),
    -- PMO Soybean Beverage with Korean Soybeans (940 ml) · 940 ml | existing catalog image
    ('a8386652-7e66-44fb-ad54-19e8faeff59f', 'PMO Soybean Beverage with Korean Soybeans', 'PMO 콩두유', '940 ml', null, 'Beverages',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/verified-sale/20261009040000/c9ef2329-bf01-4730-bef0-5b4d3853db35.webp', 'c9ef2329-bf01-4730-bef0-5b4d3853db35'),
    -- Kuki Pure Sesame Oil · 쿠키 순참기름 · 1.65 L | existing catalog image
    ('a90bdb0b-0d4f-4cca-af6e-a71fd0504721', 'Kuki Pure Sesame Oil', '쿠키 순참기름 1.65L', 'EA', null, 'Grocery',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261003-catalog-1/2fbf3453-d402-4a50-be42-bd7e5ad3fce8.jpg', '2fbf3453-d402-4a50-be42-bd7e5ad3fce8'),
    -- Old El Paso - Soft Taco Dinner Kit, 400 Gram | https://www.pricesmartfoods.com/product/old-el-paso-old-el-paso-soft-taco-dinner-kit-id-00058300461960
    ('a9e3a8aa-a10f-4f53-96c8-e20a1ca0ea3f', 'Old El Paso taco kits', '올드엘파소 타코 키트', 'selected', null, 'Grocery',
     'https://images.cdn.saveonfoods.com/cell/00058300461960.jpg', null),
    -- LOTTE CHOCOPIE 336G · 롯데 초코파이 12입 336G | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=8801062160709&BrandNo=002&LangCode=EN
    ('ab26eb97-de53-47b1-91bd-640c678b9fd8', 'Choco Cake(2 kinds)', '롯데 초코파이 2종 336g', 'pk', null, 'Grocery',
     'https://www.galleriasm.com/images/Product/8801062160709.jpg', null),
    -- Western Family - Avocados, 4 Pack, 1 Each | https://www.pricesmartfoods.com/product/western-family-avocados-4-pack-id-00033383401010
    ('abda76a2-8c27-432e-af17-86d3a2194e45', 'Avocados Mesh Bag', '牛油果包装袋 4pk', 'ea', null, 'Produce',
     'https://images.cdn.saveonfoods.com/cell/00033383401010.jpg', null),
    -- Pork Belly Shabu-Shabu · 삼겹살 샤브샤브용 · LB | existing catalog image
    ('ac74f81c-c40f-4633-a097-0566926cfb66', 'Pork Belly Hot Pot', '샤브샤브용 삼겹살', 'lb', null, 'Meat',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/onsale-20260927/9040a1b1-a790-4823-9885-7ef56a511ed7.webp', '9040a1b1-a790-4823-9885-7ef56a511ed7'),
    -- Orange - Blue Jay, Gold Mountain Navel Oranges, Medium, 113.5 Gram | https://www.pricesmartfoods.com/product/blue-jay-medium-navel-oranges-id-9911
    ('aca47bc5-bd34-4a13-8f75-19367530652e', 'Blue Jay Orange', '블루제이 오렌지', 'lb', null, 'Produce',
     'https://images.cdn.saveonfoods.com/cell/9911.jpg', null),
    -- Ding Hau Leaven Dough Green Onion Pancakes · 딩하우 발효반죽 파전 · 600 g | existing catalog image
    ('aec9ac24-581d-48b4-b153-fe59b01acaf2', 'Ding Hau Leaven Dough Green Onion Pancakes', '딩하우 파전 팬케이크 600g', 'EA', null, 'Dairy',
     'https://images.cdn.saveonfoods.com/cell/00055981601227.jpg', '3cdce965-613e-44d3-9ad1-f562b52ad4c3'),
    -- Western Family Cooked Back Ribs · 웨스턴패밀리 조리된 등갈비 · 610 g | existing catalog image
    ('afc118bd-d9e6-434d-b1e3-8a007a5a21f1', 'Western Family Pork Back Ribs Fully Cooked, Selected Varieties', '웨스턴 패밀리 완조리 돼지 등갈비', '610 g', null, 'Meat',
     'https://images.cdn.saveonfoods.com/cell/00062639318574.jpg', 'e5160acd-c83b-468f-9dd7-edabcee40713'),
    -- CJ Cooking Syrup · 청정원 요리당 · 1.2 kg | existing catalog image
    ('b0b07879-0017-486b-9421-512a543cafa0', 'Chung Jung One Cooking Syrup 1.2 kg', '청정원 요리당 1.2kg', 'EA', null, 'Grocery',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261008-round3-5/cf723048-806c-4b42-a932-dcbd9ac86cc4.jpg', 'cf723048-806c-4b42-a932-dcbd9ac86cc4'),
    -- Organic King Oyster Mushroom (Baby) · 유기농 미니 새송이버섯 · ea | existing catalog image
    ('b122e2b5-a36a-43d0-8372-bd542b158486', 'Organic King Oyster Mushroom (Baby)', '어린 새송이버섯', '2 for', null, 'Produce',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261008-round2-remaining/d3329764-99a1-4096-bb13-488e94ee4262.jpg', 'd3329764-99a1-4096-bb13-488e94ee4262'),
    -- Soo Sanuki Udon · 수 사누키 우동 · 1.15 kg | existing catalog image
    ('b1c2f06d-e7a8-4779-8b7f-2b6c64826ac5', 'Soo Sanuki Udon Noodles (1.15 kg)', '수 정통사누끼우동면', '1.15 kg', null, 'Noodles',
     'https://images.cdn.saveonfoods.com/cell/08809037610969.jpg', '8b2fd4e7-1a37-43fd-a8a2-5d2b4f2c1cea'),
    -- CROWN CARAMEL CORN MAPLE 74G · 크라운 카라멜콘 메이플 74G | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=8801111904292&BrandNo=002&LangCode=EN
    ('b1d73225-e24a-427d-bb4c-356e6ffeeacf', 'CRW Caramel Maple Corn', '크라운 카라멜 메이플콘 74g', '2 FOR', null, 'Grocery',
     'https://www.galleriasm.com/images/Product/8801111904292.jpg', null),
    -- Mega - Sardines in Tomato Chili Sauce, 155 Gram | https://www.pricesmartfoods.com/product/mega-sardines-in-tomato-chili-sauce-id-00857451000314
    ('b352aa2d-b798-41cb-9ed9-058937789389', 'Mega Sardines In Tomato Sauce (With Chili / Original) (155 g)', '', '155g', null, 'Grocery',
     'https://images.cdn.saveonfoods.com/cell/00857451000314.jpg', null),
    -- DR Imitation Crab (1 kg) · 1 kg | existing catalog image
    ('b37b2a05-f63d-4035-b9d8-5bd022c78a0c', 'DR Imitation Crab', '동원 게맛살', '1 kg / ea', null, 'Frozen',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261008-round3-2/1f2ceaf9-31c4-4478-9f09-8171cabf66d4.jpg', '1f2ceaf9-31c4-4478-9f09-8171cabf66d4'),
    -- Grass Carp Fillets (Frozen) · 냉동 잉어 필렛 · 300g | existing catalog image
    ('b41fab6b-5d4a-4e88-ae96-b7562ef83a7f', 'Grass Carp Fillets (Frozen)', '냉동 초어 생선살 300g', 'EA', null, 'Seafood',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261003-round2-1/712e8863-ccc7-47e0-9cc3-a094cb3ae6e9.jpg', '712e8863-ccc7-47e0-9cc3-a094cb3ae6e9'),
    -- ucc - Special Blend Drip Coffee, 112 Gram | https://www.pricesmartfoods.com/product/ucc-special-blend-drip-coffee-id-04901201148804
    ('b5f2cf93-01b4-47a5-b8f5-14d7ea2288fb', 'UCC Special/Mocha Blend Drip Coffee (112 g)', 'UCC  特濃咖啡滴濾咖啡', '112g', null, 'Beverages',
     'https://images.cdn.saveonfoods.com/cell/04901201148804.jpg', null),
    -- Thai Gold Frozen White Shrimp Headless 26/30 · 冷冻无头白虾 380g · ea | existing catalog image
    ('b608db2c-69dc-463a-97e6-c5d3b07ec2aa', 'Frozen Thai Gold White Shrimp Headless 26/30', '냉동 타이골드 흰새우살', '380g', null, 'Seafood',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261003-round2-1/3dc2efb1-f8cb-484a-b549-8dac81927bff.jpg', '3dc2efb1-f8cb-484a-b549-8dac81927bff'),
    -- HAEPYO SUNCHANG GUNG GOCHUJANG RED PEPPER PASTE 1KG · 해표 순창궁 태양초 찰고추장 1KG | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=8801075012620&BrandNo=002&LangCode=EN
    ('b87c2bdc-a330-493a-99ec-201c636f370d', 'Haepyo Sunchang Gung Red Pepper Paste 1 kg', '해표 순창궁 태양초고추장 1kg', 'EA', null, 'Grocery',
     'https://www.galleriasm.com/images/Product/8801075012620.jpg', null),
    -- Hankook - Kimchi, 1580 Gram | https://www.pricesmartfoods.com/product/hankook-kimchi-id-00623431000359
    ('b9d68c2c-2774-441b-a583-51b541d4fee4', 'Hankook Kimchi L', '한국김치 대용량 1580g', 'EA', null, 'Dairy',
     'https://images.cdn.saveonfoods.com/cell/00623431000359.jpg', null),
    -- Pepsi - Cola, 2 Litre | https://www.pricesmartfoods.com/product/pepsi-cola-id-00069000002612
    ('bc54f3ea-790c-46ab-8eef-d7f507ced8bd', 'Pepsi Cola Pop', '펩시 콜라 2L', '2 FOR', null, 'Grocery',
     'https://images.cdn.saveonfoods.com/cell/00069000002612.jpg', null),
    -- Superior Northern Style Tofu · 북부식 두부 · 680g | existing catalog image
    ('bcb8458c-b797-48e4-809f-cf62bcb9ed59', 'Superior Tofu Northern Style Tofu', '슈페리어 북방식 두부', '680g', null, 'Dairy',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261009-round3-9/8c4ad808-0f15-4ad1-a3a6-53c85ec2566d.jpg', '29a9e591-20ef-4224-a7e2-58769216cc7c'),
    -- DONGWON FLAKE LIGHT TUNA IN OIL(LS) 150G*4 · 동원 라이트 스텐다드 참치캔 150G*4 | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=883298615237&BrandNo=002&LangCode=EN
    ('bcc23ad9-c096-4160-8598-d495e63308ce', 'Dongwon Tuna Light (4pk) (Standard/Pepper Sauce)', '동원 라이트 참치', '150g x4', null, 'Grocery',
     'https://www.galleriasm.com/images/Product/883298615237.jpg', null),
    -- Mango - Peruvian, Fresh, 300 Gram | https://www.pricesmartfoods.com/product/fresh-psf-peruvian-mango-id-7695
    ('c043e286-d64f-44c3-b987-308596d3f353', 'Peruvian Mango', '페루산 망고', 'LB', null, 'Produce',
     'https://images.cdn.saveonfoods.com/cell/7695.jpg', null),
    -- CRD Roasted Laver 3 Flavours · 초립동 도시락김 3종 · 5g x 12 pack | existing catalog image
    ('c0e31f16-1983-42c3-b18c-bd28b973c2a5', 'CRD Well-being Roasted Laver (3 Flavours)', '초립동 웰빙 도시락김 3종', '5 g x12', null, 'Grocery',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261003-round2-2/38aa88ba-a03b-4ae0-8850-eee2d5fc5189.jpg', '38aa88ba-a03b-4ae0-8850-eee2d5fc5189'),
    -- CR Minced Garlic (1 kg) · 1 kg | existing catalog image
    ('c0e791c5-c55e-48c1-aa59-c507cc83a4d0', 'CR Minced Garlic', '다진 마늘', '1 kg', null, 'Grocery',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/verified-sale/20261009040000/273cceb0-b161-433a-b085-b02e61349b88.webp', '273cceb0-b161-433a-b085-b02e61349b88'),
    -- OURHOME CRISPY TOFU TENDERS 500G · 아워홈 바삭 두부 텐더 500G | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=8809975690375&BrandNo=002&LangCode=EN
    ('c11b79ee-2c4d-4ff4-85d9-818630d3b1a5', 'OUH Crispy Tofu Tender', '아워홈 바삭 두부텐더 500g', 'EA', null, 'Grocery',
     'https://www.galleriasm.com/images/Product/8809975690375.jpg', null),
    -- Dongwon - Canned Tuna - Original, 4 Each | https://www.pricesmartfoods.com/product/dongwon-canned-tuna-original-id-00883298615237
    ('c1e0792d-446f-4a2b-9393-5e8996103aa6', 'Dongwon Light Canned Tuna 150 g x 4', '동원 라이트 스탠다드 참치 150g×4캔', 'PK', null, 'Grocery',
     'https://images.cdn.saveonfoods.com/cell/00883298615237.jpg', null),
    -- ORION TURTLE CHIPS SEAWEED 160G · 오리온 꼬북칩 김맛 160G | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=8801117990404&BrandNo=002&LangCode=EN
    ('c3a29108-eb19-40cf-96df-80ae5d982c42', 'Orion Turtle Chips (Seaweed / Spicy Lime)', '오리온 꼬북칩 김맛·매콤 라임맛 160g (회원가 $3.50, 일반 행사 가격 $4.50)', 'EA', null, 'Grocery',
     'https://www.galleriasm.com/images/Product/8801117990404.jpg', null),
    -- ORION  TURTLE CHIPS SPICY 160G · 오리온 꼬북칩 매운맛 160G | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=8801117990305&BrandNo=002&LangCode=EN
    ('c41da3c2-882b-464c-a644-adb7fc89e1d4', 'Orion Turtle Chips Spicy', '오리온 매운 꼬북칩 160g', '3 FOR', null, 'Grocery',
     'https://www.galleriasm.com/images/Product/8801117990305.jpg', null),
    -- PriceSmart Foods - Preserved Vegetable Pork Patties, 1 Each | https://www.pricesmartfoods.com/product/pricesmart-foods-preserved-vegetable-pork-patties-id-00210489000006
    ('c48b012d-54ae-4ca9-8264-a5da755d9764', 'Preserved Vegetable Pork Patties', '매실 야채 돼지고기 패티', 'ea', null, 'Deli',
     'https://images.cdn.saveonfoods.com/cell/00210489000006.jpg', null),
    -- Sea Joy - Seasoned Seaweed Salad, 454 Gram | https://www.pricesmartfoods.com/product/sea-joy-seasoned-seaweed-salad-id-00789091610656
    ('c575429b-9ff7-4bc1-aeb8-7b11a5aa965b', 'Sea-Joy Seasoned Seaweed Salad', '씨조이 양념 해초샐러드 454g', 'EA', null, 'Frozen Food',
     'https://images.cdn.saveonfoods.com/cell/00789091610656.jpg', null),
    -- Maniker Ginseng Chicken Soup · 마니커 인삼 치킨스프 · 800g | existing catalog image
    ('c6cb5161-01c1-40d8-afab-4dccc172284d', 'Maniker Ginseng Chicken Soup (Whole Chicken)', '마니커 인삼 삼계탕 통닭 800g', 'EA', null, 'Grocery',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261003-round2-1/fb6d8c2b-911e-4181-a82b-40ca131d4810.jpg', 'fb6d8c2b-911e-4181-a82b-40ca131d4810'),
    -- KADOYA SESAME OIL 1.65L · 가도야 참기름 1.65L | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=012822009239&BrandNo=002&LangCode=EN
    ('c7660002-0389-4080-9872-5dbb09734710', 'Kadoya Pure Sesame Oil', '카도야 순참기름 1.65L', 'EA', null, 'Grocery',
     'https://www.galleriasm.com/images/Product/012822009239.jpg', null),
    -- Zespri Green/Gold Kiwi · 제스프리 그린/골드 키위 · 1.8lb | existing catalog image
    ('c822f253-2e32-44b2-8d01-38b09baefd8c', 'Zespri PSF Green/Gold Kiwi', '제스프리 골드/그린 키위', '1.8 lb', null, 'Produce',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261003-round2-2/fff7a505-8d6a-4b65-8933-9318afd8f4a6.jpg', 'fff7a505-8d6a-4b65-8933-9318afd8f4a6'),
    -- Bok Choy - Baby, Fresh, 1 Kilogram | https://www.pricesmartfoods.com/product/fresh-choice-baby-bok-choy-id-9147
    ('c8c664d8-ab0b-4099-a7c4-d74712d390fc', 'Shanghai Miu / Baby Bok Choy', '샹하이 미우', 'lb', null, 'Produce',
     'https://images.cdn.saveonfoods.com/cell/9147.jpg', null),
    -- Spam Lite 25% Less Fat · 스팸 라이트 (25% 저지방) 340G · ea | existing catalog image
    ('c9b7c709-4e8d-4b7b-96e3-0943e69ceeb9', 'Spam Lite 25% Less Fat / Less Sodium', '스팸 라이트/저지방', '2 for / 340g', null, 'Grocery',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261008-round2-remaining/af49dca1-0b48-40ee-a45b-63a36a88f818.jpg', 'af49dca1-0b48-40ee-a45b-63a36a88f818'),
    -- Six Fortune - GUAN MIAO THIN NOODLE, 600 Gram | https://www.pricesmartfoods.com/product/six-fortune-guan-miao-thin-noodle-id-04712862612050
    ('cac3c9b2-95ee-4f86-8428-869b64a9c52e', 'Six Fortune Guan Miao Thin Noodle', '식스포춘 관묘 가는 면', '600g', null, 'Grocery',
     'https://images.cdn.saveonfoods.com/cell/04712862612050.jpg', null),
    -- Vileda - Oskar Broom And Dustpan, 1 Each | https://www.pricesmartfoods.com/product/vileda-oskar-broom-and-dustpan-id-00683010210739
    ('caf60400-ee39-42d4-b4de-7c3e19488663', 'Vileda Oskar broom or mop', '빌레다 오스카 빗자루/걸레', 'ea', null, 'Household',
     'https://images.cdn.saveonfoods.com/cell/00683010210739.jpg', null),
    -- CALPICO LYCHEE  1.5L · 칼피코 리치 1.5L | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=075545006268&BrandNo=002&LangCode=EN
    ('cb3c1253-4905-42f0-a2e2-d76081ba15d6', 'Calpico Drink', '칼피코 음료', '1.5 L', null, 'Beverage',
     'https://www.galleriasm.com/images/Product/075545006268.jpg', null),
    -- Grass Carp Fillets (Frozen) · 냉동 잉어 필렛 · 300g | existing catalog image
    ('cb69168e-6206-4299-9cba-0ab3a3f0b133', 'Sliced Snakehead Fish Grass Carp Fillets (Frozen)', '黑魚片/草魚腩魚片(急凍)', '250g / 300g', null, 'Seafood',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261003-round2-1/712e8863-ccc7-47e0-9cc3-a094cb3ae6e9.jpg', '712e8863-ccc7-47e0-9cc3-a094cb3ae6e9'),
    -- Asian Pear · 가을햇살 명품배 3구 · PK | existing catalog image
    ('cbe21410-d1e0-46f5-ac83-55f389b4829a', 'Asian Pear (3 ct)', '가을햇살 명품배 3구', '3 ct', null, 'Produce',
     'https://hannamsm.com/cms-assets/img/item_image/vegi/087703196872.jpg', '30ffd930-89e8-4b0f-9936-804afb86b0b0'),
    -- Chicken - Wingette, Frozen, 1 Kilogram | https://www.pricesmartfoods.com/product/frozen-chicken-wingette-22lb-bag-id-07898506325856
    ('ccdbd093-26dd-4e19-ac58-368d96a4f8ed', 'IQF Chicken Wingettes (2.2 lb)', '冷凍雞翅(一公斤)', 'ea', null, 'Meat',
     'https://images.cdn.saveonfoods.com/cell/07898506325856.jpg', null),
    -- PALDO PORORO RED GINSENG DRINK ORANGE FLAVOUR 100ML*10 · 팔도 뽀로로 홍삼쏙쏙 오렌지 100ML*10 | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=8809296886488&BrandNo=002&LangCode=EN
    ('ce9a1bdd-d13f-4822-bee2-d1b54cf756d4', 'Paldo Pororo Ginseng Drink (10 x 100 ml)', '팔도 뽀로로 홍삼', '10 x 100 mL', null, 'Beverages',
     'https://www.galleriasm.com/images/Product/8809296886488.jpg', null),
    -- ORION POTATO CHIPS ORIGINAL 137G · 오리온 포카칩 오리지널 137G | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=8801117760205&BrandNo=002&LangCode=EN
    ('cfb0e94f-cb95-45b3-b3d9-b24564531da5', 'Orion Poca Chip Original / Onion 137 g', '오리온 포카칩 오리지널·양파 137g', 'EA', null, 'Snacks',
     'https://www.galleriasm.com/images/Product/8801117760205.JPG', null),
    -- CHUNGJUNGONE SCORCHED RICE CRUST 250G · 청정원 순쌀 누룽지 250G | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=8801024946907&BrandNo=002&LangCode=EN
    ('d0354672-55cf-4943-ba08-d641a8f4ced5', 'CJ Golden Rice Crust', '청정원 우리쌀 누룽지', '250g', null, 'Grocery',
     'https://www.galleriasm.com/images/Product/8801024946907.jpg', null),
    -- DAERIM KONYAK NOODLE 200G · DAERIM 저칼로리누들실곤약 200G | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=8801066600409&BrandNo=002&LangCode=EN
    ('d053b421-7f5d-48b4-a315-85a655b0d793', 'Konjac Noodle', '대림선 저칼로리 누들 생곤약', '200g', null, 'Grocery',
     'https://www.galleriasm.com/images/Product/8801066600409.jpg', null),
    -- CHUNGJUNGONE SOY SAUCE JIN RICH FLAVOUR 1.7L · 청정원 햇살담은 두번달여 더 진한 진간장 1.7L | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=8801052036120&BrandNo=002&LangCode=EN
    ('d09047f7-bcb4-452d-81dd-36a0dcce29a4', 'O''Food Rich Soy Sauce 1.7 L', '청정원 오푸드 진간장 1.7L', 'EA', null, 'Grocery',
     'https://www.galleriasm.com/images/Product/8801052036120.jpg', null),
    -- WATSON Korean Style Boneless Sliced Duck · 왓슨 훈제오리 슬라이스 · 800 g | existing catalog image
    ('d14ffbb0-c4f8-4fec-9a6b-461170589d87', 'WATSON KOREAN STYLE SLICED DUCK BONELESS', '왓슨 한국식 순살 오리 슬라이스 800g', 'EA', null, 'Meat',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261003-catalog-1/0daa7c56-5330-4a1a-9f42-a0f5f78c970a.jpg', '0daa7c56-5330-4a1a-9f42-a0f5f78c970a'),
    -- LOTTE POPPING CORN CHIPS NUTTY FLAVOR 134G · 롯데 꼬깔콘 고소한맛 134G | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=8801062010578&BrandNo=002&LangCode=EN
    ('d1cd7ddd-5392-4d7a-8d76-7603d9b29948', 'LT Corn Snack', '롯데 꼬깔콘', '134 g / 2 kinds / 2 for', null, 'Snacks',
     'https://www.galleriasm.com/images/Product/8801062010578.jpg', null),
    -- Nature Valley - Lunch Box Chocolate Chip Granola Bars., 5 Each | https://www.pricesmartfoods.com/product/nature-valley-lunch-box-granola-bars-chocolate-chip-id-00065633451810
    ('d40874f4-b22f-43c3-99f1-4e4d15989532', 'Nature Valley Lunch Box Chocolate Chip Bars Chewy Gran', '네이처밸리 런치박스 초콜릿칩 츄이 그래놀라바', '130 g', null, 'Snack',
     'https://images.cdn.saveonfoods.com/cell/00065633451810.jpg', null),
    -- Huggies - Little Movers Diapers, Mega Colossal Pack, Size 6, 84 Each | https://www.pricesmartfoods.com/product/huggies-little-movers-diapers-mega-colossal-pack-size-6-id-00036000535945
    ('d4233322-3285-4396-a21e-1e3a66ab0bd1', 'Huggies Mega Colossal Diapers, Selected Varieties', '하기스 메가 콜로설 기저귀 일부 품목', 'selected varieties', null, 'Health',
     'https://images.cdn.saveonfoods.com/cell/00036000535945.jpg', null),
    -- Savoury Choice - Original Taiwanese Pork Sausage, 450 Gram | https://www.pricesmartfoods.com/product/savoury-choice-original-taiwanese-pork-sausage-id-00690085342883
    ('d4e60d69-ef61-4db5-bc45-1199664e6a6d', 'Savoury Choice Frozen Pork Sausage Taiwanese', '세이버리 초이스 대만식 냉동 돼지고기 소시지 450g', 'EA', null, 'Meat',
     'https://images.cdn.saveonfoods.com/cell/00690085342883.jpg', null),
    -- OFF AND RELAX - Spa Shampoo - Moisture, 460 Millilitre | https://www.pricesmartfoods.com/product/off-and-relax-spa-shampoo-moisture-id-04580133870061
    ('d5c97087-b0a5-473f-b6e5-508c3f8ce01f', 'Off & Relax Spa Shampoo / Treatment', '오프앤릴렉스 스파 샴푸·트리트먼트 460mL (낱개 $19.99)', '2 FOR', null, 'Personal Care',
     'https://images.cdn.saveonfoods.com/cell/04580133870061.jpg', null),
    -- CJ Bibigo King Dumpling Pork · CJ 비비고 왕교자 돼지고기 · 907G PK | existing catalog image
    ('d5d989ed-9655-4416-9acc-2e7bbd55d9c1', 'CJ bibigo Pork and Vegetable Mandu (907 g)', 'CJ 왕교자 돼지고기', '907 g', null, 'Frozen Food',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261008-verified-final/192afc4d-816d-490e-954d-e22a1e3d7a99.jpg', '192afc4d-816d-490e-954d-e22a1e3d7a99'),
    -- SRS Salted Flounder (400 g) · 400 g | existing catalog image
    ('d6ac64d3-c9b0-4aba-a322-12f0b416b21f', 'SRS Frozen Salted Flounder', '수라상 냉동 가자미', '400 g', null, 'Seafood',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/verified-sale/20261009040000/7b459582-11dd-47fe-a7e2-9e6d34cf4b64.webp', '7b459582-11dd-47fe-a7e2-9e6d34cf4b64'),
    -- Pampers - Baby Wipes Sensitive, 168 Each | https://www.pricesmartfoods.com/product/pampers-baby-wipes-sensitive-id-00037000870876
    ('d6f9dc10-ee81-449c-bb81-91321559c57a', 'Pampers Baby Wipes Sensitive Fragrance Free', '팸퍼스 센서티브 무향 아기 물티슈', '168 pk', null, 'Health',
     'https://images.cdn.saveonfoods.com/cell/00037000870876.jpg', null),
    -- Applewood Butane Gas (PACK 4 PCS) · PACK 4 PCS | existing catalog image
    ('d778279f-96a0-4ed2-98e2-cecb9b960222', 'Applewood Butane Gas Pack', '부탄가스 팩', 'pack', null, 'Household',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/verified-sale/20261009040000/ef487fe2-d6f5-408e-85ec-47a2e9e068e9.webp', 'ef487fe2-d6f5-408e-85ec-47a2e9e068e9'),
    -- SEMPIO BULGOGI SAUCE 900G · 샘표 불고기양념 900G | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=8801005333337&BrandNo=002&LangCode=EN
    ('d8266f51-9356-4279-8a94-ce7401bc017e', 'Sempio Bulbobi Sauce', '샘표 불고기 소스', '900 g', null, 'Grocery',
     'https://www.galleriasm.com/images/Product/8801005333337.jpg', null),
    -- CROWN COUQUE DASSEE COFFEE 128G · 크라운 쿠크다스 커피 128G | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=8801111186087&BrandNo=002&LangCode=EN
    ('d8b29326-0a62-4421-8f66-bb1bbd3330c1', 'Crown Couque D''asse Cream Sand', '크라운 쿠크다스 크림샌드', '128G-161G PK', null, 'Snacks',
     'https://www.galleriasm.com/images/Product/8801111186087.JPG', null),
    -- Lobster - Live, Large, 1800 Gram | https://www.pricesmartfoods.com/product/live-large-lobster-id-02190350000008
    ('da95a6c1-ea78-49ca-a8ca-455d54eae7f2', 'Lobster (Live, Grade, Large)', '활 랍스터', 'lb', null, 'Seafood',
     'https://images.cdn.saveonfoods.com/cell/02190350000008.jpg', null),
    -- Bake Shop - Fresh Fruit New York Cheesecake, 6 Inch, 1 Each | https://www.pricesmartfoods.com/product/pricesmart-foods-psf-6in-fsh-fruit-ny-cheesecake-id-00062639453770
    ('dda9b7e3-dbb3-4439-b1fe-9280512ae5cb', 'PSF 6in Fresh Fruit NY Cheesecake', 'PSF 6인치 생과일 뉴욕 치즈케이크', 'ea', null, 'Bakery',
     'https://images.cdn.saveonfoods.com/cell/00062639453770.jpg', null),
    -- Yumi - Organic Watermelon Seedless, 5 Kilogram | https://www.pricesmartfoods.com/product/yumi-organic-watermelon-seedless-id-85088
    ('dec69b14-b829-458c-aa87-baf83c13a6a2', 'Yumi Organic Black Watermelon', '有機裕美西瓜', 'lb', null, 'Produce',
     'https://images.cdn.saveonfoods.com/cell/85088.jpg', null),
    -- LALASWEET GRAPE ZERO BAR 70ML*6 · 라라스윗 포도 제로바 70ML*6 | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=8809599361132&BrandNo=002&LangCode=EN
    ('e06ef729-fc8d-4ea9-882f-32df394b86bb', 'Lalasweet Zero Ice Bar 2 Flavours', '라라스윗 제로바 2종', '70ml x 6 pack', null, 'Frozen Dessert',
     'https://www.galleriasm.com/images/Product/8809599361132.jpg', null),
    -- PriceSmart Foods - Sour Plum Pork Feet, 1 Each | https://www.pricesmartfoods.com/product/pricesmart-foods-sour-plum-pork-feet-id-00284155000003
    ('e08a4105-0ad8-4acd-ad8c-08b63da0bd5e', 'Sour Plum Pork Feet Cold', '매실소스 냉채 돼지족발', 'ea', null, 'Ready-to-Eat Meals',
     'https://images.cdn.saveonfoods.com/cell/00284155000003.jpg', null),
    -- Kellogg's - Raisin Bran Crunch, 436 Gram | https://www.pricesmartfoods.com/product/kelloggs-raisin-bran-crunch-id-00064100148109
    ('e0a14737-eb2c-4e02-a856-2f722edd837a', 'Kellogg''s Raisin Bran Crunch', '켈로그 레이즌 브랜 크런치 436g', 'EA', null, 'Grocery',
     'https://images.cdn.saveonfoods.com/cell/00064100148109.jpg', null),
    -- Pomegranate - Soft Seed, Fresh, 1 Each | https://www.pricesmartfoods.com/product/soft-seed-pomegranate-id-24541
    ('e0bb679f-3f5e-465a-bd76-ce5fc8d310e4', 'Akizuki Pear / Soft Seed Pomegranate', '秋冠梨/軟籽石榴', 'box', null, 'PRODUCE',
     'https://images.cdn.saveonfoods.com/cell/24541.jpg', null),
    -- Peaches - Extra Fancy White, Fresh, 300 Gram | https://www.pricesmartfoods.com/product/fresh-extra-fancy-white-peaches-id-2974
    ('e1d444ff-2e4c-4ba5-9589-af59db9cf94b', 'White Nectarine/White Peach', '백천도/백도', 'lb', null, 'Produce',
     'https://images.cdn.saveonfoods.com/cell/2974.jpg', null),
    -- Jin's Farm Napa Cabbage · 진스농장 배추 · 40 lb box | existing catalog image
    ('e4b6b51a-caa3-4ee2-b1ea-ab96413be357', 'Jin''s Napa Cabbage 40 lb Box', '진스팜 배추 40파운드 박스 (4일 행사·코퀴틀람점 한정)', 'BOX', null, 'Produce',
     'https://images.cdn.saveonfoods.com/cell/9855.jpg', 'f84906d5-24cf-4680-9ca8-a381c78b9f10'),
    -- PriceSmart Foods - Grilled Pork and Lotus Root Patties, 4 pcs, 1 Each | https://www.pricesmartfoods.com/product/pricesmart-foods-grilled-pork-and-lotus-root-patties-id-00278090000006
    ('e4f5c6ab-cf5c-4f63-b826-ebedd976be12', 'Grilled Pork and Lotus Root Patties', '돼지고기 연근전 4개', 'PKG', null, 'Deli',
     'https://images.cdn.saveonfoods.com/cell/00278090000006.jpg', null),
    -- Homerun Ball · 해태 홈런볼 초코 128g · PK | existing catalog image
    ('e5201a26-07f1-42cf-abdc-2236f139311d', 'HT Homerun Ball Chocolate', '해태 홈런볼 초코', '128g', null, 'Snack',
     'https://hannamsm.com/cms-assets/img/item_image/grocery/020914807441.jpg', '1400b92d-e7c4-411f-ad9a-18abd3b5d5ef'),
    -- M.Y. San Skyflakes crackers · 엠와이 산 스카이플레이크 크래커 · 800 g | existing catalog image
    ('e568399f-b63f-4110-99f6-353371b831ea', 'M.Y. San SkyFlakes Crackers 800 g', '마이산 스카이플레이크 크래커 800g (회원 전용 가격 표기 포함)', 'EA', null, 'Snacks',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261008-round3-3/31aa6dfc-b521-4c7f-8751-4b3bf7824ee9.jpg', '31aa6dfc-b521-4c7f-8751-4b3bf7824ee9'),
    -- Taiwan Way - Japanese Arabiki Sausage, 300 Gram | https://www.pricesmartfoods.com/product/taiwan-way-japanese-arabiki-sausage-id-00627987933680
    ('e6d293b5-fa38-4b8a-b5f8-6a3ac68973fd', 'Taiwan Way Japanese Arabic Sausage', '타이완웨이 일본식 소시지', '300 g', null, 'Meat',
     'https://images.cdn.saveonfoods.com/cell/00627987933680.jpg', null),
    -- Cp - Authentic Asia - Shrimp Wonton Soup with Noodles, 258 Gram | https://www.pricesmartfoods.com/product/cp-authentic-asia-shrimp-wonton-soup-with-noodles-id-00628451143222
    ('e6f545ae-55b6-4a89-b796-a0e33877afb5', 'CP Shrimp Wonton Noodle with Soup (258 g)', 'CP鮮蝦雲吞麵', '258g', null, 'Frozen Food',
     'https://images.cdn.saveonfoods.com/cell/00628451143222.jpg', null),
    -- Pomelo - Pomelo Red, 1 Each | https://www.pricesmartfoods.com/product/pomelo-pomelo-red-id-3129
    ('e7289794-b280-462f-b130-afe066fe85e9', 'Red Pomelo', '레드 포멜로 중국산', 'EA', null, 'Produce',
     'https://images.cdn.saveonfoods.com/cell/3129.jpg', null),
    -- Eunha Fresh Sashimi Combo (Flounder & Rockfish & Sea Bream) (400 g) · 은하수산) 모둠회 (광어회 & 우럭회 / 광어회 & 우럭회 & 도미회) 400g · 400g | existing catalog image
    ('ea542171-d6f8-4c66-9113-dcbb8eb7b718', 'Fresh Sashimi Combo Flounder & Rockfish/Flounder & Rockfish & Sea Bream', '모둠회 광어200G+우럭200G/ 광어200G+우럭100G+도미100G 400G', 'pk', null, 'Seafood',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/verified-sale/20261009040000/979265d0-a5eb-4d05-bbbe-cdf42e53e111.webp', '979265d0-a5eb-4d05-bbbe-cdf42e53e111'),
    -- Zespri - Gold Kiwi, 1.8 Pound | https://www.pricesmartfoods.com/product/zespri-kiwifruit-psf-zespri-gold-kiwi-export-for-japan-id-04571356656280
    ('ebe7bc56-c3b5-4dc3-8ad4-533fa2e68fdb', 'Zespri Gold Kiwi (Export for Japan)', '(出口日本)奇异果', 'ea', null, 'Produce',
     'https://images.cdn.saveonfoods.com/cell/04571356656280.jpg', null),
    -- Searay Tofu Fish · 시레이 두부피시 · 250g | existing catalog image
    ('ec2162c1-9f9b-434a-93fa-af6534c73f82', 'Searay Fish Shape Tofu Fish Cake', '씨레이 생선 모양 두부 어묵 250g', '2 FOR', null, 'Grocery',
     'https://images.cdn.saveonfoods.com/cell/00827510005031.jpg', 'c1e8aab1-1612-4dbe-8df3-a47b71adaa46'),
    -- Frozen Squid Ring · 냉동 오징어 링 · 300 g | existing catalog image
    ('ed8a478c-2adb-4b93-ba83-31c09989cf59', 'Frozen Squid Ring', '냉동 오징어 링 300g (마이오퍼스 첫 4개 3.99달러)', 'EA', null, 'Seafood',
     'https://images.cdn.saveonfoods.com/cell/06091302209912.jpg', '11c241bb-1387-446e-b37d-6aeb9cd2c4dc'),
    -- Western Family Chicken Broth (946 ml) · 웨스턴 패밀리 치킨 브로스 · 946ml | existing catalog image
    ('eebe7675-0eb0-4bfe-9b49-7e1b1480ce9e', 'Western Family Chicken Broth', '웨스턴패밀리 치킨 육수 946mL', 'EA', null, 'Grocery',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/maintenance/20261003-catalog-1/a40fa534-5b55-4cd5-ac15-eb627b489638.jpg', 'a40fa534-5b55-4cd5-ac15-eb627b489638'),
    -- Ziploc - Freezer Bags Medium, Mega Pack, 75 Each | https://www.pricesmartfoods.com/product/ziploc-freezer-bags-medium-mega-pack-id-00067140001601
    ('ef261317-9c63-418f-8a9f-1ed89fb979dd', 'Ziploc sandwich or freezer bags mega pack', '지퍼락 샌드위치/냉동백 메가팩', 'mega pack', null, 'Household',
     'https://images.cdn.saveonfoods.com/cell/00067140001601.jpg', null),
    -- Foongs Kitchen - Shrimp Dumpling Har Gow, 384 Gram | https://www.pricesmartfoods.com/product/foongs-kitchen-shrimp-dumpling-har-gow-id-00061391246880
    ('f04e06c8-a85c-4124-8426-21585b56d504', 'Foong''s Kitchen Shrimp Dumpling Har Gow (384 g)', '퐁스 키친 새우 만두 하가우', '384g', null, 'Grocery',
     'https://images.cdn.saveonfoods.com/cell/00061391246880.jpg', null),
    -- SPAM REGULAR 340G · 스팸 레귤러 340G | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=037600705165&BrandNo=002&LangCode=EN
    ('f1027e44-c0c2-4b2c-90f1-e4c77e3f4a7a', 'Spam (340 g)', '', '340 g', null, 'Grocery',
     'https://www.galleriasm.com/images/Product/037600705165.jpg', null),
    -- Premium Sponge Cake · 프리미엄 스펀지 케이크 · 120 g | existing catalog image
    ('f1d61ad5-3ec2-4796-b2c0-fe33fccbc594', 'Premium Sponge Cake', '프리미엄 스펀지 케이크 120g', 'EA', null, 'Bakery',
     'https://images.cdn.saveonfoods.com/cell/00062639446338.jpg', '941087c4-ad16-4417-a292-ad2cea0ae041'),
    -- CHUNGJUNGONE SCORCHED RICE CRUST 250G · 청정원 순쌀 누룽지 250G | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=8801024946907&BrandNo=002&LangCode=EN
    ('f3561db1-7c9b-4da3-8f4b-fccf4403d2c0', 'CJ Scorched Rice', '청정원 우리쌀 누룽지', '250G EA', null, 'Rice/Grain',
     'https://www.galleriasm.com/images/Product/8801024946907.jpg', null),
    -- Japanese Long Onion · 일본 대파 · 2 for | existing catalog image
    ('f39ac47a-5e53-45a7-963a-9fcc97731ba3', 'Japanese Long Green Onion', '일본 대파 (2단 묶음)', '2 FOR', null, 'Produce',
     'https://hannamsm.com/cms-assets/img/item_image/vegi/7869.jpg', 'ced1d606-cb8a-483b-9045-b633eb7692a2'),
    -- Nin Jiom - Herbal Candy Original, 60 Gram | https://www.pricesmartfoods.com/product/nin-jiom-herbal-candy-original-id-00081364361846
    ('f4a14eb8-ecd5-4656-a8f6-f18561649566', 'Nin Jiom Herbal Candy', '닌지옴 허브 사탕 60g', 'EA', null, 'Grocery',
     'https://images.cdn.saveonfoods.com/cell/00081364361846.jpg', null),
    -- SRS Salted Flounder (400 g) · 400 g | existing catalog image
    ('f4bc9e4b-28ae-4720-a97a-623739f598d6', 'SRS Frozen Salted Flounder (400 g)', '', '400 g', null, 'Seafood',
     'https://jmxbvqrvxshlybeomagw.supabase.co/storage/v1/object/public/product-images/verified-sale/20261009040000/7b459582-11dd-47fe-a7e2-9e6d34cf4b64.webp', '7b459582-11dd-47fe-a7e2-9e6d34cf4b64'),
    -- GROUND SOYBEANS STEW 600G · 콩비지찌개 600G | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=100001196266&BrandNo=002&LangCode=EN
    ('f4ceb288-4f2e-4170-a1ac-834e0b90cad5', 'Ground Soybean Stew', '콩비지찌개', null, null, 'Deli',
     'https://www.galleriasm.com/images/Product/100001196266.jpg', null),
    -- Seara - Frozen Chicken Wingettes 4.4LB, 2 Kilogram | https://www.pricesmartfoods.com/product/seara-frozen-chicken-wingettes-44lb-id-07894904248834
    ('f52a99b8-8746-420a-9260-4abae2564d65', 'IQF Chicken Wingette', '냉동 닭날개', '2kg', null, 'Meat',
     'https://images.cdn.saveonfoods.com/cell/07894904248834.jpg', null),
    -- Kicking Horse - Organic Ground Coffee, Three Sisters Medium Roast, 284 Gram | https://www.pricesmartfoods.com/product/kicking-horse-three-sisters-organic-ground-coffee-medium-roast-id-00629070900081
    ('fc0f1f41-3547-48d1-9a62-b0526b40cf89', 'Kicking Horse Ground Coffee 3 Sisters', '키킹호스 쓰리 시스터즈 분쇄커피 284g', 'EA', null, 'Grocery',
     'https://images.cdn.saveonfoods.com/cell/00629070900081.jpg', null),
    -- CJ BIBIGO VEGETABLE DUMPLINGS KIMCHI FLAVOURED 770G · CJ 비비고 왕교자 김치 만두 770G | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=8801007957609&BrandNo=002&LangCode=EN
    ('fc95b1a7-c36b-4c18-8315-f17ea3ad09b0', 'Bibigo Kimchi Vegetable Dumplings 770 g', '비비고 김치왕교자 770g', 'EA', null, 'Frozen Food',
     'https://www.galleriasm.com/images/Product/8801007957609.jpg', null),
    -- HUY FONG SRIRACHA HOT CHILI SAUCE 714ML · 휴퐁 스리라차 핫 칠리소스 714ML | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=024463063167&BrandNo=002&LangCode=EN
    ('fd423242-5e92-458e-944a-498a2768beb5', 'Huy Fong Sriracha Hot Chili Sauce (714 ml)', '스리라차 핫소스 714ml', '714 ml', null, 'Sauces & Condiments',
     'https://www.galleriasm.com/images/Product/024463063167.jpg', null),
    -- CHUNGJUNGONE SEAFOOD & OYSTER SAUCE 250G · 청정원 해물 굴소스 고소한 맛 250G | https://www.galleriasm.com/Category/ProductDetailView?prodBarcode=8801052733845&BrandNo=002&LangCode=EN
    ('fe6931dd-36f4-4abb-9f26-9427e592949e', 'Chungjungone Seafood Oyster Sauce (250 g)', '청정원 고소한 해물굴소스 250g', '250 g', null, 'Sauces & Condiments',
     'https://www.galleriasm.com/images/Product/8801052733845.jpg', null),
    -- Almond Croissant · 아몬드 크루아상 · 2 pc | existing catalog image
    ('ff20fa55-f974-446a-bf36-137f8848506b', 'Almond Croissant 2pc', '아몬드 크루아상 2개입 2×100g (마이오퍼스 첫 2개 6.99달러)', 'PKG', null, 'Bakery',
     'https://images.cdn.saveonfoods.com/cell/00062639496548.jpg', '3c77185b-ea8d-499d-89fe-80c499d9d850')
)
update public.products as product
set thumbnail_url = reviewed.image_url
from reviewed_images as reviewed
where product.id = reviewed.id::uuid
  and nullif(btrim(product.thumbnail_url), '') is null
  and product.english_name is not distinct from reviewed.expected_english_name
  and product.korean_name is not distinct from reviewed.expected_korean_name
  and product.unit is not distinct from reviewed.expected_unit
  and product.brand is not distinct from reviewed.expected_brand
  and product.category is not distinct from reviewed.expected_category
  and (
    reviewed.donor_id is null or exists (
      select 1 from public.products as donor
      where donor.id = reviewed.donor_id::uuid and donor.thumbnail_url = reviewed.image_url
    )
  );
