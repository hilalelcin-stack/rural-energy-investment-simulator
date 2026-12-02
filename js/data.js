/* js/data.js — Statik veri: 81 il (P81), resmî il yüzölçümleri (PAREA, km²) ve model sabitleri (C).
 * Tarayıcıda window.KES.data, Node'da require('./data.js') ile kullanılır.
 * Kaynaklar: NASA POWER (GHI), ERA5 (rüzgar), EPDK 2024, YEKDEM. Değerler v11 ile birebir aynıdır.
 * (v11'deki kullanılmayan DCNT ilçe sayısı tablosu kaldırıldı.)
 */
(function(root){
'use strict';
const KES=root.KES=root.KES||{};

// ════════════════════════════════════
// 81 İL VERİSİ
// id: plaka · n: ad · la/lo: merkez · ghi: kWh/m²/yıl · w: rüzgar m/s · t: arazi (1 düz,2 engebeli,3 dağlık)
// cl: iklim · el: rakım (m) · u: kırsal elektriksiz hane %
// ════════════════════════════════════
const P81=[
  {id:1,n:"Adana",la:37.00,lo:35.33,ghi:1820,w:3.5,t:2,cl:"Akdeniz",el:65,u:2},
  {id:2,n:"Adıyaman",la:37.76,lo:38.27,ghi:1780,w:3.2,t:3,cl:"Sıcak Karasal",el:678,u:10},
  {id:3,n:"Afyonkarahisar",la:38.76,lo:30.54,ghi:1680,w:3.8,t:2,cl:"Karasal",el:1030,u:3},
  {id:4,n:"Ağrı",la:39.72,lo:43.05,ghi:1620,w:3.4,t:3,cl:"Kara İklimi",el:1650,u:15},
  {id:5,n:"Amasya",la:40.65,lo:35.83,ghi:1550,w:3.1,t:2,cl:"Karadeniz",el:412,u:3},
  {id:6,n:"Ankara",la:39.92,lo:32.85,ghi:1720,w:3.9,t:1,cl:"Karasal",el:938,u:1},
  {id:7,n:"Antalya",la:36.90,lo:30.70,ghi:1900,w:3.8,t:3,cl:"Akdeniz",el:45,u:1},
  {id:8,n:"Artvin",la:41.18,lo:41.82,ghi:1380,w:3.6,t:3,cl:"Karadeniz",el:600,u:8},
  {id:9,n:"Aydın",la:37.85,lo:27.85,ghi:1780,w:4.2,t:2,cl:"Akdeniz",el:62,u:1},
  {id:10,n:"Balıkesir",la:39.65,lo:27.88,ghi:1620,w:4.8,t:2,cl:"Geçiş",el:98,u:2},
  {id:11,n:"Bilecik",la:40.15,lo:30.07,ghi:1580,w:3.5,t:2,cl:"Geçiş",el:520,u:2},
  {id:12,n:"Bingöl",la:38.88,lo:40.50,ghi:1680,w:3.3,t:3,cl:"Kara İklimi",el:1150,u:12},
  {id:13,n:"Bitlis",la:38.40,lo:42.10,ghi:1620,w:3.1,t:3,cl:"Kara İklimi",el:1580,u:14},
  {id:14,n:"Bolu",la:40.73,lo:31.61,ghi:1520,w:3.4,t:3,cl:"Karadeniz",el:742,u:3},
  {id:15,n:"Burdur",la:37.72,lo:30.29,ghi:1780,w:4.1,t:2,cl:"Akd.-Karasal",el:957,u:2},
  {id:16,n:"Bursa",la:40.18,lo:29.07,ghi:1580,w:3.6,t:2,cl:"Akd.-Karasal",el:155,u:1},
  {id:17,n:"Çanakkale",la:40.15,lo:26.41,ghi:1620,w:5.8,t:2,cl:"Akdeniz",el:4,u:1},
  {id:18,n:"Çankırı",la:40.60,lo:33.62,ghi:1620,w:3.4,t:2,cl:"Karasal",el:756,u:3},
  {id:19,n:"Çorum",la:40.55,lo:34.95,ghi:1580,w:3.5,t:2,cl:"Karasal",el:798,u:3},
  {id:20,n:"Denizli",la:37.78,lo:29.09,ghi:1750,w:4.3,t:2,cl:"Akdeniz",el:358,u:1},
  {id:21,n:"Diyarbakır",la:37.91,lo:40.22,ghi:1820,w:4.5,t:1,cl:"Sıcak Karasal",el:675,u:5},
  {id:22,n:"Edirne",la:41.68,lo:26.56,ghi:1580,w:4.2,t:1,cl:"Geçiş",el:41,u:1},
  {id:23,n:"Elazığ",la:38.67,lo:39.22,ghi:1720,w:3.8,t:3,cl:"Kara İklimi",el:1000,u:7},
  {id:24,n:"Erzincan",la:39.75,lo:39.49,ghi:1650,w:3.5,t:3,cl:"Kara İklimi",el:1185,u:10},
  {id:25,n:"Erzurum",la:39.91,lo:41.27,ghi:1520,w:3.4,t:3,cl:"Kara İklimi",el:1890,u:14},
  {id:26,n:"Eskişehir",la:39.78,lo:30.52,ghi:1650,w:3.9,t:1,cl:"Karasal",el:792,u:2},
  {id:27,n:"Gaziantep",la:37.07,lo:37.38,ghi:1820,w:4.2,t:1,cl:"Sıcak Karasal",el:855,u:3},
  {id:28,n:"Giresun",la:40.91,lo:38.39,ghi:1380,w:3.8,t:3,cl:"Karadeniz",el:354,u:5},
  {id:29,n:"Gümüşhane",la:40.46,lo:39.48,ghi:1480,w:3.3,t:3,cl:"Karadeniz",el:1218,u:8},
  {id:30,n:"Hakkari",la:37.57,lo:43.74,ghi:1680,w:3.2,t:3,cl:"Kara İklimi",el:1780,u:20},
  {id:31,n:"Hatay",la:36.40,lo:36.34,ghi:1820,w:3.5,t:2,cl:"Akdeniz",el:100,u:2},
  {id:32,n:"Isparta",la:37.76,lo:30.55,ghi:1750,w:4.0,t:2,cl:"Akd.-Karasal",el:1035,u:2},
  {id:33,n:"Mersin",la:36.80,lo:34.63,ghi:1850,w:3.6,t:2,cl:"Akdeniz",el:3,u:2},
  {id:34,n:"İstanbul",la:41.01,lo:28.95,ghi:1520,w:4.1,t:1,cl:"Geçiş",el:41,u:0},
  {id:35,n:"İzmir",la:38.42,lo:27.14,ghi:1750,w:5.2,t:2,cl:"Akdeniz",el:25,u:1},
  {id:36,n:"Kars",la:40.60,lo:43.10,ghi:1480,w:3.8,t:3,cl:"Kara İklimi",el:1768,u:12},
  {id:37,n:"Kastamonu",la:41.37,lo:33.78,ghi:1500,w:3.3,t:3,cl:"Karadeniz",el:800,u:4},
  {id:38,n:"Kayseri",la:38.73,lo:35.49,ghi:1720,w:4.5,t:2,cl:"Karasal",el:1058,u:2},
  {id:39,n:"Kırklareli",la:41.73,lo:27.22,ghi:1560,w:4.5,t:1,cl:"Geçiş",el:241,u:1},
  {id:40,n:"Kırşehir",la:39.14,lo:34.16,ghi:1680,w:4.2,t:1,cl:"Karasal",el:986,u:2},
  {id:41,n:"Kocaeli",la:40.85,lo:29.88,ghi:1500,w:3.8,t:1,cl:"Geçiş",el:76,u:1},
  {id:42,n:"Konya",la:37.87,lo:32.49,ghi:1780,w:4.2,t:1,cl:"Karasal",el:1021,u:2},
  {id:43,n:"Kütahya",la:39.42,lo:29.98,ghi:1620,w:3.7,t:2,cl:"Karasal",el:969,u:2},
  {id:44,n:"Malatya",la:38.35,lo:38.31,ghi:1750,w:3.9,t:3,cl:"Kara İklimi",el:945,u:5},
  {id:45,n:"Manisa",la:38.62,lo:27.43,ghi:1700,w:4.6,t:2,cl:"Akdeniz",el:71,u:1},
  {id:46,n:"Kahramanmaraş",la:37.58,lo:36.94,ghi:1820,w:3.8,t:3,cl:"Sıcak Karasal",el:568,u:4},
  {id:47,n:"Mardin",la:37.31,lo:40.74,ghi:1850,w:4.3,t:1,cl:"Sıcak Karasal",el:1080,u:7},
  {id:48,n:"Muğla",la:37.21,lo:28.37,ghi:1820,w:4.5,t:2,cl:"Akdeniz",el:646,u:1},
  {id:49,n:"Muş",la:38.73,lo:41.50,ghi:1580,w:3.2,t:3,cl:"Kara İklimi",el:1420,u:14},
  {id:50,n:"Nevşehir",la:38.62,lo:34.72,ghi:1720,w:4.0,t:1,cl:"Karasal",el:1260,u:2},
  {id:51,n:"Niğde",la:37.97,lo:34.68,ghi:1720,w:4.1,t:2,cl:"Karasal",el:1347,u:2},
  {id:52,n:"Ordu",la:40.98,lo:37.88,ghi:1380,w:3.5,t:3,cl:"Karadeniz",el:92,u:4},
  {id:53,n:"Rize",la:41.02,lo:40.52,ghi:1320,w:3.2,t:3,cl:"Karadeniz",el:8,u:6},
  {id:54,n:"Sakarya",la:40.69,lo:30.43,ghi:1500,w:3.6,t:2,cl:"Karadeniz",el:30,u:1},
  {id:55,n:"Samsun",la:41.29,lo:36.33,ghi:1450,w:4.2,t:2,cl:"Karadeniz",el:45,u:2},
  {id:56,n:"Siirt",la:37.93,lo:41.95,ghi:1780,w:3.5,t:3,cl:"Sıcak Karasal",el:900,u:10},
  {id:57,n:"Sinop",la:42.02,lo:35.15,ghi:1420,w:5.5,t:3,cl:"Karadeniz",el:26,u:3},
  {id:58,n:"Sivas",la:39.75,lo:37.02,ghi:1650,w:3.8,t:2,cl:"Kara İklimi",el:1285,u:5},
  {id:59,n:"Tekirdağ",la:40.98,lo:27.51,ghi:1560,w:4.3,t:1,cl:"Geçiş",el:141,u:1},
  {id:60,n:"Tokat",la:40.31,lo:36.55,ghi:1550,w:3.3,t:2,cl:"Karadeniz",el:623,u:3},
  {id:61,n:"Trabzon",la:41.00,lo:39.72,ghi:1350,w:3.8,t:3,cl:"Karadeniz",el:39,u:2},
  {id:62,n:"Tunceli",la:39.10,lo:39.55,ghi:1650,w:3.4,t:3,cl:"Kara İklimi",el:985,u:12},
  {id:63,n:"Şanlıurfa",la:37.16,lo:38.79,ghi:1950,w:4.8,t:1,cl:"Sıcak Karasal",el:547,u:6},
  {id:64,n:"Uşak",la:38.68,lo:29.41,ghi:1680,w:4.0,t:2,cl:"Karasal",el:918,u:2},
  {id:65,n:"Van",la:38.50,lo:43.38,ghi:1680,w:3.5,t:3,cl:"Kara İklimi",el:1665,u:15},
  {id:66,n:"Yozgat",la:39.82,lo:34.81,ghi:1620,w:3.7,t:2,cl:"Karasal",el:1298,u:3},
  {id:67,n:"Zonguldak",la:41.45,lo:31.80,ghi:1450,w:3.9,t:3,cl:"Karadeniz",el:138,u:2},
  {id:68,n:"Aksaray",la:38.37,lo:34.04,ghi:1720,w:4.2,t:1,cl:"Karasal",el:967,u:2},
  {id:69,n:"Bayburt",la:40.26,lo:40.23,ghi:1450,w:3.2,t:3,cl:"Kara İklimi",el:1668,u:10},
  {id:70,n:"Karaman",la:37.18,lo:33.22,ghi:1780,w:4.0,t:1,cl:"Karasal",el:1039,u:2},
  {id:71,n:"Kırıkkale",la:39.85,lo:33.51,ghi:1650,w:3.6,t:1,cl:"Karasal",el:694,u:1},
  {id:72,n:"Batman",la:37.89,lo:41.13,ghi:1820,w:3.8,t:2,cl:"Sıcak Karasal",el:540,u:6},
  {id:73,n:"Şırnak",la:37.52,lo:42.46,ghi:1780,w:3.4,t:3,cl:"Sıcak Karasal",el:1210,u:18},
  {id:74,n:"Bartın",la:41.63,lo:32.34,ghi:1450,w:3.5,t:3,cl:"Karadeniz",el:38,u:2},
  {id:75,n:"Ardahan",la:41.11,lo:42.70,ghi:1420,w:3.6,t:3,cl:"Kara İklimi",el:1829,u:15},
  {id:76,n:"Iğdır",la:39.92,lo:44.05,ghi:1680,w:4.2,t:1,cl:"Kara İklimi",el:845,u:8},
  {id:77,n:"Yalova",la:40.65,lo:29.27,ghi:1500,w:3.7,t:2,cl:"Geçiş",el:5,u:1},
  {id:78,n:"Karabük",la:41.20,lo:32.62,ghi:1480,w:3.4,t:3,cl:"Karadeniz",el:722,u:2},
  {id:79,n:"Kilis",la:36.72,lo:37.12,ghi:1880,w:3.9,t:1,cl:"Sıcak Karasal",el:652,u:2},
  {id:80,n:"Osmaniye",la:37.07,lo:36.25,ghi:1820,w:3.6,t:3,cl:"Akdeniz",el:136,u:2},
  {id:81,n:"Düzce",la:40.84,lo:31.16,ghi:1450,w:3.5,t:2,cl:"Karadeniz",el:114,u:2}
];
const PAREA={1:13844,2:7614,3:14230,4:11376,5:5520,6:25706,7:20723,8:7436,9:8007,10:14292,11:4307,12:8125,13:8022,14:11051,15:7175,16:11043,17:9887,18:8369,19:12820,20:11868,21:15355,22:6241,23:9153,24:11903,25:25065,26:13652,27:6222,28:6934,29:6575,30:7729,31:5403,32:8933,33:15853,34:5461,35:11869,36:9590,37:13108,38:16917,39:6550,40:6570,41:3626,42:38257,43:11875,44:12313,45:13120,46:14327,47:8891,48:13338,49:8196,50:5467,51:7312,52:6001,53:3920,54:4817,55:9579,56:5406,57:5862,58:28488,59:6218,60:9958,61:4685,62:7774,63:18584,64:5341,65:19069,66:14123,67:3644,68:7626,69:3652,70:9163,71:4365,72:4694,73:7172,74:2143,75:5557,76:3587,77:846,78:3987,79:1521,80:3767,81:2875};

// ════════════════════════════════════
// SİMÜLASYON SABİTLERİ — MURAT HOCA DÜZELTMELERİ v10
// ════════════════════════════════════
const C={
  SOLAR_PR:0.75,
  SOLAR_USD:921,       // $/kWp (35.000÷38)
  SOLAR_MAINT:0.015,
  BATT_RATIO:0.35,     // off-grid batarya = %35 CAPEX
  BATT_YEAR:10,
  BATT_DEG:0.025,      // [YENİ] yıllık %2.5 batarya kapasite düşüşü
  CF_MIN:0.15,         // [YENİ] rüzgar fizibilite eşiği — CF<%15 → fizibil değil
  TBN_KW:50,
  TBN_USD:65789,       // $/türbin
  TBN_MAINT:0.025,
  WIND_MIN:4.0,
  GRID_KM_USD:2368,    // $/km malzeme (%60 USD)
  GRID_KM_TL:60000,    // TL/km işçilik (%40)
  GRID_TRAFO_USD:3947,
  GRID_TRAFO_TL:100000,
  GRID_MAINT:0.035,
  TRAFO_CAP:1.25,
  KWH_HANE:3600,       // kWh/yıl/hane başlangıç
  REAL_DISC:0.08,
  YEK_S:0.133,YEK_W:0.073,YEK_YR:10,
  USD_ENF:0.03
};

KES.data={P81,PAREA,C};
if(typeof module!=='undefined'&&module.exports)module.exports=KES.data;
})(typeof window!=='undefined'?window:globalThis);
