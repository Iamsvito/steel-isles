# 鋼鐵列島

用卡坦島的配件，在真實的地圖上打一場從 1836 到 1945 年的桌上兵棋。棋盤和棋子放桌上，錢、市場、議會、國策、外交、戰鬥和計分交給這個網站。

**開始玩：<https://iamsvito.github.io/steel-isles/>**

2 到 4 國，每國可以兩個人合作，最多 8 個人。一台裝置放桌上輪流用就能玩完整局，也可以每人用自己的手機。規則都在網站裡，按「規則」。

## 怎麼操作
- **一張卡片，一件事。** 網站說現在要做什麼，做完按下面那顆大按鈕。其他資訊收在「市場、國家、世界」三頁。
- **每個人只能按自己的國家。** 每個動作都記著是哪一台裝置按的，不是自己的國家，引擎就不算。一台輪流用的時候，輪到誰就只能按誰的。
- **會動到別人的事，要他自己按。** 打仗時各填各的部隊，守方自己選怎麼擋。停戰、消滅沒地方退的部隊、收回被佔的城鎮，都要對方說好。
- **點地圖做事。** 點格子可以蓋村莊、宣戰、進攻，點城鎮可以升級或攻下。點最上面的國家，可以宣戰、簽條約、求和、給錢。
- **錢和城鎮都記在網站上。** 每國有多少錢寫在最上面。城鎮放到地圖上以後，每回合拿哪些牌、有哪些港口、哪裡罷工，網站自己算。手牌、部隊和鐵路還是看桌上。

## 和朋友連線
1. 一個人開新戰局，選「每個人用自己的手機」，挑好自己的國家，會出現 QR 碼和 6 個字的房號。
2. 朋友掃碼、打開連結，或在首頁輸入房號。不用帳號，也不用安裝。
3. 每個人選一個國家，之後誰按了什麼，大家馬上看到。沒有人選的國家會自動跳過。

- **國家不會被拿走。** 換了手機，要原來的手機按「好」才會換過來。原來的手機不在線上，就由一起玩的另一個人答應，十分鐘都沒有人回答才能直接接手。不是自己答應換掉的，回來隨時可以拿回去。
- **有人不在線上，大家可以先跳過他。** 他的國家不會變，別人也不能打他，他一回來就接著玩。

- **沒有房主。** 每台裝置都有整局的紀錄，誰先離開都不影響。斷線時照樣能按，連回來會自動補齊。
- 訊息同時走四台免費的公用 MQTT 伺服器（EMQX、HiveMQ、Coreflux、TBMQ），有一台通就能玩。後兩台走 443 埠，學校或公司的網路比較不會擋。它們不保證一直都在。全部停擺時，單機照玩，或用「複製存檔碼」把進度貼到別台裝置。
- 內容用房號算出的金鑰加密，伺服器看不到。但知道房號的人就能進來選國家，所以只傳給朋友。
- 想用自己的伺服器：在瀏覽器主控台執行 `localStorage['sil.broker']='"wss://你的網址"'`，每台裝置都要設。

## 真實地圖
| 戰場 | 一格約 | 國家 |
|---|---|---|
| 台灣 | 39 公里 | 北部、中部、東部、南部 |
| 日本 | 140 公里 | 關東、西國、奧羽、關西 |
| 東亞 | 390 公里 | 日本、俄羅斯、朝鮮、大清 |
| 東南亞 | 430 公里 | 暹羅、大南、呂宋、荷屬東印度 |
| 歐洲 | 450 公里 | 英國、法國、普魯士、俄羅斯 |
| 西線 | 180 公里 | 法國、英國、低地國、德國 |
| 地中海 | 430 公里 | 西班牙、奧地利、埃及、鄂圖曼 |
| 中東 | 510 公里 | 鄂圖曼、埃及、內志、波斯 |
| 北美 | 630 公里 | 美國、加拿大、加州、墨西哥 |
| 南美 | 720 公里 | 巴西、秘魯、新格拉納達、阿根廷 |
| 非洲 | 1000 公里 | 埃及、索科托、衣索比亞、祖魯 |
| 世界 | 2840 公里 | 美國、英國、巴西、日本 |

也可以自己框：到地圖工坊按「自己框一塊」，搜尋地名（關東、法國、地中海），拖動、縮放，網站會照真實地形換算成板塊，並檢查你的配件夠不夠擺。

板塊的算法：起伏大的是山脈，小的是丘陵，平地看氣候和衛星影像分成麥田、森林、牧場，沙漠片只放在真的沙漠或油田，金礦片放在真的產金的地方。每種板塊的數量不會超過本體、海洋、騎士、商人與野蠻人、寶藏巨龍與冒險者這五盒的總和。

## 河流
河從格子中央流過，穿過邊線流到下一格，最後出海。12 個戰場的河照真實河道核對過，自己框的地方由網站現算。

「商人與野蠻人」的兩片河流板塊是固定的直線：短的是山脈、丘陵、沼澤，長的是山脈、丘陵、牧場、沼澤。歐洲的框特別轉了 14 度，讓短的剛好是萊茵河，長的剛好是多瑙河。台灣的濁水溪、東亞的長江、西線的默茲河也放得下短的那片。其他的河用紙條標，`site/strips.html` 可以印，一張 A4 就夠。

規則有四件事：鐵路要蓋橋才能過河，打進有河的格子攻方 −1，部隊可以坐船，通海的河邊城鎮算通用港。細節在網站的「規則」裡。開局可以關掉，玩到一半也能在「選單」補上。每個人用自己的手機時，地圖和河要在開始以前改好。

## 檔案
| 檔案 | 內容 |
|---|---|
| `site/js/data.js` | 時代、法律、國策、世界大事、戰術等所有數值 |
| `site/js/engine.js` | 規則引擎，不碰畫面。整局就是一串動作，照順序重算就得到局面 |
| `site/js/mapgen.js` | 自由拼圖、數字分配、配件檢查、地圖碼 |
| `site/js/geo.js` | 真實地形換算成板塊、分主場、取地名、搜尋 |
| `site/js/theatres.js` | 12 個內建戰場（由 `tools/theatres.js` 產生） |
| `site/js/world.js` | 全世界的海岸、河流、地形、地名（由 `tools/pack.py` 產生），用到才下載，約 470 KB |
| `site/js/atlas.js` `site/img/` | 真實地形圖的繪製與底圖 |
| `site/js/net.js` | 房間連線：MQTT、加密、補漏 |
| `site/js/sync.js` | 存檔。公開網站用房間連線，在 Claude 的頁面裡用那裡的共享資料庫 |
| `site/js/rules.js` | 規則書 |
| `site/strips.html` | 列印用的河流紙條 |
| `site/js/art.js` | 板塊、城鎮、兵牌、議會的圖案 |
| `site/js/kit.js` | 介面共用的零件和這台裝置的狀態。按鈕走 `data-a`（動作）和 `data-v`（值） |
| `site/js/play.js` | 遊戲畫面：現在這張卡、點地圖、宣戰和打仗的問答 |
| `site/js/pages.js` | 市場、國家、世界三頁，和從下面彈出來的面板 |
| `site/js/shop.js` | 地圖工坊、自己框地方、怎麼擺 |
| `site/js/ui.js` `site/css/site.css` | 首頁、開新局、規則頁、房間，還有把畫面組起來 |

沒有建置步驟，`site/` 就是整個網站。在自己電腦上看：`python3 -m http.server -d site 8000`，再打開 <http://localhost:8000>。

## 測試與發佈
`npm test` 會檢查檔案、每個程式的名字有沒有撞到、舊存檔重播、2,000 多張地圖、河流、300 個隨機框的地方、戰爭流程、540 局機器人對戰、240 局「一方只能控制一方」的亂玩，以及用假裝置模擬的房間連線，大約一分鐘。

`tests/market.js` 檢查世界市場：每回合都有貨在漲跌，市場那一頁和輪到你的卡片都寫得對。

`tests/consent.js` 把偷改別人國家的方法一個一個試過，再走一遍正當的流程。`tests/sides.js` 亂玩的時候，每個動作都檢查：別台裝置的國家有沒有變，變了是不是因為規則或他自己答應。

每個程式都掛在同一個 `SIL` 上。兩個程式用了同一個名字，後面的會悄悄蓋掉前面的。2.1 版就這樣壞過：一開戰，地圖頁就不會動。`tests/names.js` 專門擋這個。

存檔是一串動作，引擎改了，舊戰局重播出來就可能不一樣。`tests/old-saves.json` 是加上河流以前那一版玩出來的六局，新功能要用新的欄位打開（像 `new` 動作的 `riv` 和 `v3`），不能動到舊的結果。舊戰局按一下就能換成 3.0 的玩法，那一下也是一個動作（`v3`）。

`v3: 2` 是嚴格版：會動到別台裝置的國家的動作，一律要那台裝置按。3.0 剛出的那幾個鐘頭開的局是 `v3: 1`，打開時會自動加一個動作升上來，之前的照原來的算。引擎改到新舊網頁會算出不同結果時，把 `net.js` 的 `EV` 加 1，同一間房裡有人的網頁比較舊，就會請大家重新整理。

推到 `main` 就會自動測試並發佈到 GitHub Pages（`.github/workflows/deploy.yml`）。測試沒過就不會發佈，網站維持上一版。發佈後會順便確認公用伺服器還在不在，結果寫在執行紀錄裡，不影響發佈。

第一次要到 Settings → Pages，把 Source 選成 GitHub Actions。

## 重做地圖資料
改內建戰場只要編輯 `tools/theatre_list.js`，執行 `node tools/theatres.js`，有問題會標 ✗。`node tools/cands.js r-tw` 可以列出每一格能用的地名。標題字有新增時執行 `python3 tools/fonts.py`。

要重做全世界的資料，先把原始檔放進 `geo/`（不進版本控制），再依序執行：

| 指令 | 需要 `geo/` 裡的 | 產生 |
|---|---|---|
| `python3 tools/terrain.py` | `etopo10.nc`、`basemap_data/`、`global_land_mask/`、`kgcpy/`（後三個是同名 Python 套件的資料夾） | `geo/layers.npz` |
| `python3 tools/classify.py` | 上一步、`ne_10m_populated_places.geojson` | `tools/data/cls.npz` |
| `python3 tools/vector.py` | `ne_10m_land`、`ne_10m_minor_islands`、`ne_10m_lakes` | `tools/data/coast.txt` |
| `python3 tools/rivers.py` | `ne_10m_rivers_lake_centerlines`、`ne_10m_rivers_europe` | `tools/data/rivers.txt` |
| `node tools/towns.js` | npm 的 `taiwan-atlas`、`topojson-client` | `tools/data/towns.json` |
| `python3 tools/pack.py` | `ne_10m_populated_places`、`ne_10m_admin_1_states_provinces`、`ne_10m_geography_regions_polys`、`ne_10m_geography_marine_polys`、`ne_50m_admin_0_countries` | `site/js/world.js` |
| `python3 tools/relief.py` | `basemap_data/`、`global_land_mask/` | `site/img/` 的底圖 |

`ne_` 開頭的都是 [Natural Earth](https://github.com/nvkelso/natural-earth-vector/tree/master/geojson) 的 GeoJSON。前面幾步的結果已經存在 `tools/data/`，只改地名的話從 `pack.py` 開始就好。只改河的話，編輯 `tools/river_list.txt`，執行 `rivers.py`，再用 `python3 tools/addriv.py` 換進 `world.js`，不必有其他原始檔。

## 資料來源
- 海岸線、湖泊、河流、地名、行政區：[Natural Earth](https://www.naturalearthdata.com/)，公有領域
- 高程：NOAA ETOPO1
- 陰影地形：Shaded Relief（Tom Patterson）。衛星影像：NASA Blue Marble
- 氣候帶：Rubel 等（2017），Köppen–Geiger 分類，取自 [kgcpy](https://github.com/cwru-sdle/kgcpy)
- 台灣鄉鎮：內政部開放資料，取自 [taiwan-atlas](https://github.com/dkaoster/taiwan-atlas)
- QR 碼：[lean-qr](https://github.com/davidje13/lean-qr)，MIT 授權

這是玩家自製的非官方規則，和 CATAN、Paradox Interactive 沒有關係，也沒有使用他們的圖或文字。板塊、棋子和卡片要用你自己的桌遊。
