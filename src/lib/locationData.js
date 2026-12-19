// Shared Country -> State -> City -> ZIP cascading master data & helpers
// used by Admin Portal's AddClient and Sales Portal's ClientForm / ContactForm.
import { Country, State, City } from 'country-state-city';

export const COUNTRY_DATA = [
  {
    name: 'India',
    code: '+91',
    currency: 'INR',
    states: [
      {
        name: 'Andhra Pradesh',
        cities: ['Visakhapatnam', 'Vijayawada', 'Guntur', 'Nellore', 'Kurnool', 'Tirupati'],
      },
      {
        name: 'Assam',
        cities: ['Guwahati', 'Silchar', 'Dibrugarh', 'Jorhat', 'Nagaon', 'Tinsukia'],
      },
      {
        name: 'Bihar',
        cities: ['Patna', 'Gaya', 'Bhagalpur', 'Muzaffarpur', 'Purnia', 'Darbhanga'],
      },
      {
        name: 'Chandigarh',
        cities: ['Chandigarh'],
      },
      {
        name: 'Delhi',
        cities: ['New Delhi', 'North Delhi', 'South Delhi', 'East Delhi', 'West Delhi', 'Central Delhi'],
      },
      {
        name: 'Gujarat',
        cities: ['Ahmedabad', 'Surat', 'Vadodara', 'Rajkot', 'Bhavnagar', 'Gandhinagar', 'Jamnagar'],
      },
      {
        name: 'Haryana',
        cities: ['Gurugram', 'Faridabad', 'Panipat', 'Ambala', 'Karnal', 'Hisar', 'Rohtak'],
      },
      {
        name: 'Himachal Pradesh',
        cities: ['Shimla', 'Dharamshala', 'Mandi', 'Solan'],
      },
      {
        name: 'Jharkhand',
        cities: ['Ranchi', 'Jamshedpur', 'Dhanbad', 'Bokaro'],
      },
      {
        name: 'Karnataka',
        cities: ['Bengaluru', 'Mysuru', 'Hubballi', 'Mangaluru', 'Belagavi', 'Davanagere', 'Ballari'],
      },
      {
        name: 'Kerala',
        cities: ['Thiruvananthapuram', 'Kochi', 'Kozhikode', 'Kollam', 'Thrissur', 'Kannur'],
      },
      {
        name: 'Madhya Pradesh',
        cities: ['Bhopal', 'Indore', 'Jabalpur', 'Gwalior', 'Ujjain', 'Sagar'],
      },
      {
        name: 'Maharashtra',
        cities: ['Mumbai', 'Pune', 'Nagpur', 'Thane', 'Nashik', 'Aurangabad', 'Navi Mumbai', 'Solapur'],
      },
      {
        name: 'Odisha',
        cities: ['Bhubaneswar', 'Cuttack', 'Rourkela', 'Berhampur', 'Sambalpur', 'Puri'],
      },
      {
        name: 'Punjab',
        cities: ['Ludhiana', 'Amritsar', 'Jalandhar', 'Patiala', 'Bathinda', 'Mohali'],
      },
      {
        name: 'Rajasthan',
        cities: ['Jaipur', 'Jodhpur', 'Kota', 'Bikaner', 'Ajmer', 'Udaipur', 'Bhilwara'],
      },
      {
        name: 'Tamil Nadu',
        cities: ['Chennai', 'Coimbatore', 'Madurai', 'Tiruchirappalli', 'Salem', 'Tirunelveli', 'Erode'],
      },
      {
        name: 'Telangana',
        cities: ['Hyderabad', 'Warangal', 'Nizamabad', 'Karimnagar', 'Ramagundam', 'Khammam'],
      },
      {
        name: 'Uttar Pradesh',
        cities: ['Noida', 'Greater Noida', 'Ghaziabad', 'Lucknow', 'Kanpur', 'Agra', 'Varanasi', 'Prayagraj', 'Meerut'],
      },
      {
        name: 'Uttarakhand',
        cities: ['Dehradun', 'Haridwar', 'Roorkee', 'Haldwani', 'Rudrapur', 'Rishikesh'],
      },
      {
        name: 'West Bengal',
        cities: ['Kolkata', 'Howrah', 'Durgapur', 'Asansol', 'Siliguri', 'Bardhaman'],
      },
    ],
  },
  {
    name: 'United States',
    code: '+1',
    currency: 'USD',
    states: [
      {
        name: 'California',
        cities: ['Los Angeles', 'San Francisco', 'San Diego', 'San Jose', 'Sacramento', 'Fresno', 'Oakland'],
      },
      {
        name: 'New York',
        cities: ['New York City', 'Buffalo', 'Rochester', 'Yonkers', 'Syracuse', 'Albany'],
      },
      {
        name: 'Texas',
        cities: ['Houston', 'San Antonio', 'Dallas', 'Austin', 'Fort Worth', 'El Paso', 'Arlington'],
      },
      {
        name: 'Florida',
        cities: ['Miami', 'Orlando', 'Tampa', 'Jacksonville', 'St. Petersburg', 'Hialeah'],
      },
      {
        name: 'Illinois',
        cities: ['Chicago', 'Aurora', 'Naperville', 'Joliet', 'Rockford', 'Springfield'],
      },
      {
        name: 'Washington',
        cities: ['Seattle', 'Spokane', 'Tacoma', 'Vancouver', 'Bellevue', 'Kent'],
      },
      {
        name: 'Massachusetts',
        cities: ['Boston', 'Worcester', 'Springfield', 'Cambridge', 'Lowell', 'Brockton'],
      },
      {
        name: 'Georgia',
        cities: ['Atlanta', 'Augusta', 'Columbus', 'Savannah'],
      },
      {
        name: 'Pennsylvania',
        cities: ['Philadelphia', 'Pittsburgh', 'Allentown'],
      },
      {
        name: 'Ohio',
        cities: ['Columbus', 'Cleveland', 'Cincinnati', 'Toledo'],
      },
      {
        name: 'North Carolina',
        cities: ['Charlotte', 'Raleigh', 'Greensboro', 'Durham'],
      },
      {
        name: 'Michigan',
        cities: ['Detroit', 'Grand Rapids', 'Warren'],
      },
      {
        name: 'New Jersey',
        cities: ['Newark', 'Jersey City', 'Paterson'],
      },
      {
        name: 'Virginia',
        cities: ['Virginia Beach', 'Norfolk', 'Richmond'],
      },
    ],
  },
  {
    name: 'United Kingdom',
    code: '+44',
    currency: 'GBP',
    states: [
      {
        name: 'England',
        cities: ['London', 'Manchester', 'Birmingham', 'Leeds', 'Liverpool', 'Bristol', 'Sheffield'],
      },
      {
        name: 'Scotland',
        cities: ['Edinburgh', 'Glasgow', 'Aberdeen', 'Dundee', 'Inverness', 'Stirling'],
      },
      {
        name: 'Wales',
        cities: ['Cardiff', 'Swansea', 'Newport', 'Wrexham', 'Bangor', 'St Asaph'],
      },
      {
        name: 'Northern Ireland',
        cities: ['Belfast', 'Derry', 'Lisburn', 'Newry', 'Armagh'],
      },
    ],
  },
  {
    name: 'Canada',
    code: '+1',
    currency: 'USD',
    states: [
      {
        name: 'Ontario',
        cities: ['Toronto', 'Ottawa', 'Mississauga', 'Brampton', 'Hamilton', 'London'],
      },
      {
        name: 'Quebec',
        cities: ['Montreal', 'Quebec City', 'Laval', 'Gatineau', 'Longueuil'],
      },
      {
        name: 'British Columbia',
        cities: ['Vancouver', 'Victoria', 'Surrey', 'Burnaby', 'Richmond', 'Kelowna'],
      },
      {
        name: 'Alberta',
        cities: ['Calgary', 'Edmonton', 'Red Deer', 'Lethbridge', 'St. Albert'],
      },
    ],
  },
  {
    name: 'Australia',
    code: '+61',
    currency: 'USD',
    states: [
      {
        name: 'New South Wales',
        cities: ['Sydney', 'Newcastle', 'Central Coast', 'Wollongong', 'Maitland'],
      },
      {
        name: 'Victoria',
        cities: ['Melbourne', 'Geelong', 'Ballarat', 'Bendigo', 'Shepparton'],
      },
      {
        name: 'Queensland',
        cities: ['Brisbane', 'Gold Coast', 'Sunshine Coast', 'Townsville', 'Cairns'],
      },
      {
        name: 'Western Australia',
        cities: ['Perth', 'Bunbury', 'Geraldton', 'Kalgoorlie', 'Albany'],
      },
    ],
  },
  {
    name: 'United Arab Emirates',
    code: '+971',
    currency: 'USD',
    states: [
      {
        name: 'Dubai',
        cities: ['Dubai City', 'Deira', 'Jumeirah', 'Downtown Dubai', 'Bur Dubai'],
      },
      {
        name: 'Abu Dhabi',
        cities: ['Abu Dhabi City', 'Al Ain', 'Al Dhafra', 'Madinat Zayed'],
      },
      {
        name: 'Sharjah',
        cities: ['Sharjah City', 'Khor Fakkan', 'Kalba', 'Al Dhaid'],
      },
      {
        name: 'Ajman',
        cities: ['Ajman City'],
      },
    ],
  },
  {
    name: 'Germany',
    code: '+49',
    currency: 'EUR',
    states: [
      {
        name: 'Bavaria',
        cities: ['Munich', 'Nuremberg', 'Augsburg', 'Regensburg', 'Ingolstadt'],
      },
      {
        name: 'Berlin',
        cities: ['Berlin', 'Spandau', 'Pankow', 'Mitte', 'Charlottenburg'],
      },
      {
        name: 'North Rhine-Westphalia',
        cities: ['Cologne', 'Dusseldorf', 'Dortmund', 'Essen', 'Bonn'],
      },
      {
        name: 'Hesse',
        cities: ['Frankfurt', 'Wiesbaden', 'Kassel'],
      },
      {
        name: 'Hamburg',
        cities: ['Hamburg'],
      },
    ],
  },
  {
    name: 'France',
    code: '+33',
    currency: 'EUR',
    states: [
      {
        name: 'Ile-de-France',
        cities: ['Paris', 'Boulogne-Billancourt', 'Saint-Denis', 'Argenteuil', 'Montreuil'],
      },
      {
        name: 'Auvergne-Rhone-Alpes',
        cities: ['Lyon', 'Saint-Etienne', 'Grenoble', 'Villeurbanne', 'Clermont-Ferrand'],
      },
      {
        name: "Provence-Alpes-Cote d'Azur",
        cities: ['Marseille', 'Nice', 'Toulon', 'Aix-en-Provence', 'Avignon'],
      },
    ],
  },
  {
    name: 'Singapore',
    code: '+65',
    currency: 'USD',
    states: [
      {
        name: 'Central Region',
        cities: ['Downtown Core', 'Marina Bay', 'Orchard', 'Bukit Merah', 'Toa Payoh'],
      },
      {
        name: 'East Region',
        cities: ['Tampines', 'Bedok', 'Pasir Ris'],
      },
      {
        name: 'West Region',
        cities: ['Jurong East', 'Clementi', 'Bukit Batok'],
      },
    ],
  },
  {
    name: 'Japan',
    code: '+81',
    currency: 'USD',
    states: [
      {
        name: 'Kanto',
        cities: ['Tokyo', 'Yokohama', 'Kawasaki', 'Saitama', 'Chiba'],
      },
      {
        name: 'Kansai',
        cities: ['Osaka', 'Kyoto', 'Kobe', 'Sakai', 'Nara'],
      },
      {
        name: 'Chubu',
        cities: ['Nagoya', 'Shizuoka', 'Niigata'],
      },
    ],
  },
  {
    name: 'China',
    code: '+86',
    currency: 'USD',
    states: [
      {
        name: 'Beijing',
        cities: ['Beijing', 'Chaoyang', 'Haidian', 'Fengtai'],
      },
      {
        name: 'Shanghai',
        cities: ['Shanghai', 'Pudong', 'Minhang', 'Baoshan'],
      },
      {
        name: 'Guangdong',
        cities: ['Guangzhou', 'Shenzhen', 'Dongguan', 'Foshan', 'Zhongshan'],
      },
      {
        name: 'Zhejiang',
        cities: ['Hangzhou', 'Ningbo'],
      },
    ],
  },
  {
    name: 'Brazil',
    code: '+55',
    currency: 'USD',
    states: [
      {
        name: 'Sao Paulo',
        cities: ['Sao Paulo', 'Guarulhos', 'Campinas', 'Sao Bernardo do Campo'],
      },
      {
        name: 'Rio de Janeiro',
        cities: ['Rio de Janeiro', 'Sao Goncalo', 'Duque de Caxias', 'Nova Iguacu'],
      },
    ],
  },
  {
    name: 'South Africa',
    code: '+27',
    currency: 'USD',
    states: [
      {
        name: 'Gauteng',
        cities: ['Johannesburg', 'Pretoria', 'Soweto', 'Sandton'],
      },
      {
        name: 'Western Cape',
        cities: ['Cape Town', 'Stellenbosch', 'George', 'Paarl'],
      },
    ],
  },
  {
    name: 'Saudi Arabia',
    code: '+966',
    currency: 'USD',
    states: [
      {
        name: 'Riyadh',
        cities: ['Riyadh', 'Al Kharj', 'Diriyah'],
      },
      {
        name: 'Makkah',
        cities: ['Jeddah', 'Mecca', 'Taif'],
      },
    ],
  },
  {
    name: 'Netherlands',
    code: '+31',
    currency: 'EUR',
    states: [
      {
        name: 'North Holland',
        cities: ['Amsterdam', 'Haarlem', 'Zaanstad', 'Haarlemmermeer'],
      },
      {
        name: 'South Holland',
        cities: ['Rotterdam', 'The Hague', 'Leiden', 'Delft'],
      },
    ],
  },
];

export const CITY_ZIP_MAP = {
  // India — Andhra Pradesh
  Visakhapatnam: ['530001', '530002', '530016', '530017'],
  Vijayawada: ['520001', '520002', '520010'],
  Guntur: ['522001', '522002', '522004'],
  Nellore: ['524001', '524002', '524004'],
  Kurnool: ['518001', '518002', '518004'],
  Tirupati: ['517501', '517502', '517507'],
  // India — Assam
  Guwahati: ['781001', '781005', '781006', '781022'],
  Silchar: ['788001', '788002', '788005'],
  Dibrugarh: ['786001', '786003', '786004'],
  Jorhat: ['785001', '785004'],
  Nagaon: ['782001', '782002'],
  Tinsukia: ['786125', '786145'],
  // India — Bihar
  Patna: ['800001', '800004', '800014', '800020'],
  Gaya: ['823001', '823002'],
  Bhagalpur: ['812001', '812002'],
  Muzaffarpur: ['842001', '842002'],
  Purnia: ['854301', '854302'],
  Darbhanga: ['846004', '846001'],
  // India — Chandigarh
  Chandigarh: ['160001', '160002', '160017', '160022'],
  // India — Delhi
  'New Delhi': ['110001', '110002', '110003', '110011', '110021'],
  'North Delhi': ['110007', '110009', '110054'],
  'South Delhi': ['110016', '110017', '110019', '110024', '110048'],
  'East Delhi': ['110031', '110032', '110051', '110092'],
  'West Delhi': ['110015', '110018', '110027', '110058'],
  'Central Delhi': ['110001', '110002', '110005', '110006'],
  // India — Gujarat
  Ahmedabad: ['380001', '380006', '380015', '380054'],
  Surat: ['395001', '395003', '395007'],
  Vadodara: ['390001', '390005', '390007'],
  Rajkot: ['360001', '360002', '360005'],
  Bhavnagar: ['364001', '364002'],
  Gandhinagar: ['382010', '382016', '382021'],
  Jamnagar: ['361001', '361005'],
  // India — Haryana
  Gurugram: ['122001', '122002', '122003', '122018', '122051'],
  Faridabad: ['121001', '121002', '121003', '121004'],
  Panipat: ['132103', '132104'],
  Ambala: ['134003', '133001'],
  Karnal: ['132001', '132002'],
  Hisar: ['125001', '125004'],
  Rohtak: ['124001', '124002'],
  // India — Himachal Pradesh
  Shimla: ['171001', '171002', '171009'],
  Dharamshala: ['176215', '176216'],
  Mandi: ['175001', '175005'],
  Solan: ['173211', '173212'],
  // India — Jharkhand
  Ranchi: ['834001', '834002', '834008'],
  Jamshedpur: ['831001', '831002', '831011'],
  Dhanbad: ['826001', '826004'],
  Bokaro: ['827001', '827004'],
  // India — Karnataka
  Bengaluru: ['560001', '560002', '560025', '560034', '560066', '560100'],
  Mysuru: ['570001', '570004', '570009'],
  Hubballi: ['580020', '580021', '580029'],
  Mangaluru: ['575001', '575002', '575003'],
  Belagavi: ['590001', '590002'],
  Davanagere: ['577001', '577002'],
  Ballari: ['583101', '583102'],
  // India — Kerala
  Thiruvananthapuram: ['695001', '695004', '695014'],
  Kochi: ['682001', '682011', '682016', '682030'],
  Kozhikode: ['673001', '673004'],
  Kollam: ['691001', '691008'],
  Thrissur: ['680001', '680004'],
  Kannur: ['670001', '670002'],
  // India — Madhya Pradesh
  Bhopal: ['462001', '462003', '462011', '462016'],
  Indore: ['452001', '452002', '452010'],
  Jabalpur: ['482001', '482002'],
  Gwalior: ['474001', '474002'],
  Ujjain: ['456001', '456010'],
  Sagar: ['470001', '470002'],
  // India — Maharashtra
  Mumbai: ['400001', '400002', '400004', '400050', '400076', '400099'],
  Pune: ['411001', '411002', '411004', '411014', '411038', '411057'],
  Nagpur: ['440001', '440010', '440012'],
  Thane: ['400601', '400602', '400604'],
  Nashik: ['422001', '422002', '422005'],
  Aurangabad: ['431001', '431003', '431005'],
  'Navi Mumbai': ['400703', '400705', '400706'],
  Solapur: ['413001', '413002'],
  // India — Odisha
  Bhubaneswar: ['751001', '751002', '751007', '751010'],
  Cuttack: ['753001', '753002'],
  Rourkela: ['769001', '769002'],
  Berhampur: ['760001', '760004'],
  Sambalpur: ['768001', '768004'],
  Puri: ['752001', '752002'],
  // India — Punjab
  Ludhiana: ['141001', '141002', '141003'],
  Amritsar: ['143001', '143002'],
  Jalandhar: ['144001', '144002'],
  Patiala: ['147001', '147002'],
  Bathinda: ['151001', '151005'],
  Mohali: ['160055', '160059', '160062'],
  // India — Rajasthan
  Jaipur: ['302001', '302004', '302015', '302020'],
  Jodhpur: ['342001', '342003'],
  Kota: ['324001', '324005'],
  Bikaner: ['334001', '334004'],
  Ajmer: ['305001', '305004'],
  Udaipur: ['313001', '313002'],
  Bhilwara: ['311001', '311002'],
  // India — Tamil Nadu
  Chennai: ['600001', '600002', '600028', '600034', '600096'],
  Coimbatore: ['641001', '641002', '641018'],
  Madurai: ['625001', '625002', '625020'],
  Tiruchirappalli: ['620001', '620002', '620018'],
  Salem: ['636001', '636004'],
  Tirunelveli: ['627001', '627002'],
  Erode: ['638001', '638002'],
  // India — Telangana
  Hyderabad: ['500001', '500003', '500034', '500081', '500084'],
  Warangal: ['506001', '506002'],
  Nizamabad: ['503001', '503002'],
  Karimnagar: ['505001', '505002'],
  Ramagundam: ['505208', '505209'],
  Khammam: ['507001', '507002'],
  // India — Uttar Pradesh
  Noida: ['201301', '201303', '201304', '201305', '201307', '201309'],
  'Greater Noida': ['201306', '201308', '201310', '201318'],
  Ghaziabad: ['201001', '201002', '201005', '201009', '201010', '201012'],
  Lucknow: ['226001', '226010', '226016', '226024'],
  Kanpur: ['208001', '208002', '208005'],
  Agra: ['282001', '282002', '282004'],
  Varanasi: ['221001', '221002', '221005'],
  Prayagraj: ['211001', '211002', '211003'],
  Meerut: ['250001', '250002', '250004'],
  // India — Uttarakhand
  Dehradun: ['248001', '248002', '248007'],
  Haridwar: ['249401', '249403'],
  Roorkee: ['247667', '247668'],
  Haldwani: ['263139', '263141'],
  Rudrapur: ['263153', '263145'],
  Rishikesh: ['249201', '249202'],
  // India — West Bengal
  Kolkata: ['700001', '700019', '700029', '700091'],
  Howrah: ['711101', '711102', '711104'],
  Durgapur: ['713201', '713203', '713212'],
  Asansol: ['713301', '713304'],
  Siliguri: ['734001', '734005'],
  Bardhaman: ['713101', '713104'],

  // USA
  'Los Angeles': ['90001', '90012', '90024', '90028', '90210'],
  'San Francisco': ['94102', '94103', '94107', '94110', '94114'],
  'San Diego': ['92101', '92103', '92109', '92121'],
  'San Jose': ['95110', '95112', '95113', '95125'],
  Sacramento: ['95814', '95816', '95825'],
  Fresno: ['93701', '93710', '93721'],
  Oakland: ['94601', '94607', '94612'],
  'New York City': ['10001', '10002', '10003', '10011', '10016', '10021'],
  Buffalo: ['14201', '14202', '14209'],
  Rochester: ['14604', '14607', '14620'],
  Yonkers: ['10701', '10704', '10710'],
  Syracuse: ['13202', '13204', '13210'],
  Albany: ['12201', '12203', '12207'],
  Houston: ['77001', '77002', '77008', '77019', '77056'],
  'San Antonio': ['78201', '78205', '78212'],
  Dallas: ['75201', '75202', '75204', '75219'],
  Austin: ['78701', '78702', '78704', '78745'],
  'Fort Worth': ['76102', '76104', '76107'],
  'El Paso': ['79901', '79902', '79912'],
  Arlington: ['76001', '76010', '76011'],
  Miami: ['33101', '33125', '33130', '33139'],
  Orlando: ['32801', '32803', '32819'],
  Tampa: ['33602', '33606', '33609'],
  Jacksonville: ['32202', '32204', '32207'],
  'St. Petersburg': ['33701', '33704', '33713'],
  Hialeah: ['33010', '33012', '33016'],
  Chicago: ['60601', '60602', '60606', '60611', '60614'],
  Aurora: ['60502', '60504', '60505'],
  Naperville: ['60540', '60563', '60565'],
  Joliet: ['60431', '60432', '60435'],
  Rockford: ['61101', '61104', '61107'],
  Springfield: ['62701', '62702', '62704'],
  Seattle: ['98101', '98104', '98109', '98115', '98121'],
  Spokane: ['99201', '99202', '99204'],
  Tacoma: ['98402', '98405', '98409'],
  Bellevue: ['98004', '98005', '98006'],
  Kent: ['98030', '98031', '98032'],
  Boston: ['02108', '02110', '02115', '02116', '02215'],
  Worcester: ['01602', '01604', '01608'],
  Cambridge: ['02138', '02139', '02140'],
  Lowell: ['01850', '01852', '01854'],
  Brockton: ['02301', '02302'],
  Atlanta: ['30301', '30303', '30308', '30309'],
  Augusta: ['30901', '30904'],
  Columbus: ['31901', '43215'],
  Savannah: ['31401', '31404'],
  Philadelphia: ['19102', '19103', '19104', '19107'],
  Pittsburgh: ['15213', '15219', '15222'],
  Allentown: ['18101', '18102', '18104'],
  Cleveland: ['44113', '44114', '44115'],
  Cincinnati: ['45202', '45219', '45220'],
  Toledo: ['43604', '43606'],
  Charlotte: ['28202', '28203', '28204'],
  Raleigh: ['27601', '27603', '27607'],
  Greensboro: ['27401', '27403'],
  Durham: ['27701', '27705', '27707'],
  Detroit: ['48201', '48202', '48226'],
  'Grand Rapids': ['49503', '49504'],
  Warren: ['48088', '48089', '48091'],
  Newark: ['07102', '07104', '07105'],
  'Jersey City': ['07302', '07304', '07306'],
  Paterson: ['07501', '07503', '07505'],
  'Virginia Beach': ['23451', '23452', '23454'],
  Norfolk: ['23504', '23507', '23510'],
  Richmond: ['23219', '23220', '23221'],

  // UK
  London: ['EC1A 1BB', 'W1A 1AA', 'SW1A 1AA', 'E1 6AN', 'WC2N 5DU'],
  Manchester: ['M1 1AE', 'M2 1HN', 'M3 1ER', 'M4 1LE'],
  Birmingham: ['B1 1AA', 'B2 4ND', 'B3 3AG', 'B5 4BU'],
  Leeds: ['LS1 1UR', 'LS1 4HY', 'LS2 7EY'],
  Liverpool: ['L1 1JD', 'L2 2DH', 'L3 1BX'],
  Bristol: ['BS1 1AA', 'BS1 4TR', 'BS8 1TH'],
  Sheffield: ['S1 1AA', 'S1 2HH', 'S10 2TN'],
  Edinburgh: ['EH1 1YZ', 'EH2 2ER', 'EH8 9YL'],
  Glasgow: ['G1 1XQ', 'G2 1DY', 'G3 6LP'],
  Aberdeen: ['AB10 1XG', 'AB11 5BN'],
  Dundee: ['DD1 1DB', 'DD1 4HN'],
  Inverness: ['IV1 1AA', 'IV2 3AA'],
  Stirling: ['FK8 1AA', 'FK9 4LA'],
  Cardiff: ['CF10 1AA', 'CF10 3NQ', 'CF11 9LJ'],
  Swansea: ['SA1 1AA', 'SA1 3QQ'],
  Newport: ['NP19 0AA', 'NP20 1AA'],
  Wrexham: ['LL11 1AA', 'LL13 8AA'],
  Bangor: ['LL57 1AA', 'LL57 2DG'],
  'St Asaph': ['LL17 0AA', 'LL17 0RD'],
  Belfast: ['BT1 1AA', 'BT1 5GS', 'BT7 1NN'],
  Derry: ['BT48 6AA', 'BT48 7AA'],
  Lisburn: ['BT27 4AA', 'BT28 1AA'],
  Newry: ['BT34 1AA', 'BT35 6AA'],
  Armagh: ['BT60 1AA', 'BT61 7AA'],

  // Canada
  Toronto: ['M5H 2N2', 'M5V 2T6', 'M4W 1A1', 'M5R 1X9'],
  Ottawa: ['K1P 1J1', 'K1A 0A6', 'K2P 1L5'],
  Mississauga: ['L5B 1M2', 'L4Z 1S2', 'L5A 1X1'],
  Brampton: ['L6T 0A1', 'L6V 1A1', 'L6Y 1N7'],
  Hamilton: ['L8P 1A1', 'L8R 1A1', 'L8S 4L8'],
  Montreal: ['H2Y 1C6', 'H3A 0G4', 'H3B 2Y5'],
  'Quebec City': ['G1R 4P5', 'G1K 3X2'],
  Laval: ['H7T 1A1', 'H7V 2X8'],
  Gatineau: ['J8X 3X7', 'J8Y 1A1'],
  Longueuil: ['J4H 1A1', 'J4K 1A1'],
  Vancouver: ['V6B 1A1', 'V6Z 2W1', 'V6E 1E5'],
  Victoria: ['V8W 1N6', 'V8V 1X4'],
  Surrey: ['V3T 1V8', 'V3S 1A1'],
  Burnaby: ['V5H 2A1', 'V5G 1A1'],
  Richmond_CA: ['V6X 1A1', 'V6Y 2A1'],
  Kelowna: ['V1Y 1A1', 'V1W 1A1'],
  Calgary: ['T2P 1J9', 'T2R 0X6', 'T2N 1N4'],
  Edmonton: ['T5J 0N3', 'T5K 0K1', 'T6G 2R3'],
  'Red Deer': ['T4N 1A1', 'T4R 1A1'],
  Lethbridge: ['T1J 0A1', 'T1K 3M4'],
  'St. Albert': ['T8N 1A1', 'T8N 3Z9'],

  // Australia
  Sydney: ['2000', '2001', '2010', '2060'],
  Newcastle: ['2300', '2302', '2303'],
  'Central Coast': ['2250', '2260', '2261'],
  Wollongong: ['2500', '2502', '2519'],
  Maitland: ['2320', '2321', '2323'],
  Melbourne: ['3000', '3004', '3006', '3008'],
  Geelong: ['3220', '3218', '3221'],
  Ballarat: ['3350', '3355'],
  Bendigo: ['3550', '3555'],
  Shepparton: ['3630', '3631'],
  Brisbane: ['4000', '4006', '4101'],
  'Gold Coast': ['4217', '4215', '4218'],
  'Sunshine Coast': ['4558', '4551', '4557'],
  Townsville: ['4810', '4811', '4814'],
  Cairns: ['4870', '4878'],
  Perth: ['6000', '6004', '6005'],
  Bunbury: ['6230', '6231'],
  Geraldton: ['6530', '6531'],
  Kalgoorlie: ['6430', '6432'],
  Albany_AU: ['6330'],

  // UAE
  'Dubai City': ['00000', '337-1500', 'P.O. Box 1111'],
  Deira: ['00000', 'P.O. Box 1122'],
  Jumeirah: ['00000', 'P.O. Box 1133'],
  'Downtown Dubai': ['00000', 'P.O. Box 9440'],
  'Bur Dubai': ['00000', 'P.O. Box 1144'],
  'Abu Dhabi City': ['00000', 'P.O. Box 2222'],
  'Al Ain': ['00000', 'P.O. Box 1003'],
  'Al Dhafra': ['00000', 'P.O. Box 5000'],
  'Madinat Zayed': ['00000', 'P.O. Box 5100'],
  'Sharjah City': ['00000', 'P.O. Box 3333'],
  'Khor Fakkan': ['00000', 'P.O. Box 10400'],
  Kalba: ['00000', 'P.O. Box 11100'],
  'Al Dhaid': ['00000', 'P.O. Box 13000'],
  'Ajman City': ['00000', 'P.O. Box 4444'],

  // Germany
  Munich: ['80331', '80333', '80335', '80539'],
  Nuremberg: ['90402', '90403', '90408'],
  Augsburg: ['86150', '86152', '86159'],
  Regensburg: ['93047', '93049'],
  Ingolstadt: ['85049', '85051'],
  Berlin: ['10115', '10117', '10178', '10179'],
  Spandau: ['13581', '13585', '13597'],
  Pankow: ['13187', '13189'],
  Mitte: ['10115', '10117', '10178'],
  Charlottenburg: ['10585', '10623', '10629'],
  Cologne: ['50667', '50668', '50670'],
  Dusseldorf: ['40210', '40212', '40213'],
  Dortmund: ['44135', '44137', '44139'],
  Essen: ['45127', '45128', '45130'],
  Bonn: ['53111', '53113', '53115'],
  Frankfurt: ['60311', '60313', '60329'],
  Wiesbaden: ['65183', '65185'],
  Kassel: ['34117', '34119'],
  Hamburg: ['20095', '20097', '20099', '20354'],

  // France
  Paris: ['75001', '75002', '75008', '75011', '75015'],
  'Boulogne-Billancourt': ['92100'],
  'Saint-Denis': ['93200', '93210'],
  Argenteuil: ['95100'],
  Montreuil: ['93100'],
  Lyon: ['69001', '69002', '69003', '69006'],
  'Saint-Etienne': ['42000', '42100'],
  Grenoble: ['38000', '38100'],
  Villeurbanne: ['69100'],
  'Clermont-Ferrand': ['63000', '63100'],
  Marseille: ['13001', '13002', '13006', '13008'],
  Nice: ['06000', '06100', '06200'],
  Toulon: ['83000', '83100'],
  'Aix-en-Provence': ['13100', '13090'],
  Avignon: ['84000'],

  // Singapore
  'Downtown Core': ['018956', '048619', '068809'],
  'Marina Bay': ['018981', '018989'],
  Orchard: ['238801', '238839', '238873'],
  'Bukit Merah': ['159088', '169072'],
  'Toa Payoh': ['310190', '319191'],
  Tampines: ['529508', '529510'],
  Bedok: ['469001', '460208'],
  'Pasir Ris': ['519457', '519599'],
  'Jurong East': ['609601', '608526'],
  Clementi: ['129588', '120442'],
  'Bukit Batok': ['659081', '650155'],

  // Japan
  Tokyo: ['100-0001', '104-0061', '150-0002', '160-0022'],
  Yokohama: ['220-0011', '231-0002'],
  Kawasaki: ['210-0007', '211-0063'],
  Saitama: ['330-0802', '330-0854'],
  Chiba: ['260-0013', '261-0023'],
  Osaka: ['530-0001', '541-0041', '542-0076'],
  Kyoto: ['600-8001', '604-8006'],
  Kobe: ['650-0001', '651-0087'],
  Sakai: ['590-0075', '590-0985'],
  Nara: ['630-8215', '630-8122'],
  Nagoya: ['450-0002', '460-0008'],
  Shizuoka: ['420-0852', '422-8067'],
  Niigata: ['950-0087', '951-8067'],

  // China
  Beijing: ['100000', '100004', '100020'],
  Chaoyang: ['100020', '100027'],
  Haidian: ['100080', '100084'],
  Fengtai: ['100071', '100073'],
  Shanghai: ['200000', '200001', '200020'],
  Pudong: ['200120', '200135'],
  Minhang: ['201100', '201199'],
  Baoshan: ['200940', '201900'],
  Guangzhou: ['510000', '510030', '510620'],
  Shenzhen: ['518000', '518001', '518057'],
  Dongguan: ['523000', '523071'],
  Foshan: ['528000', '528200'],
  Zhongshan: ['528400', '528403'],
  Hangzhou: ['310000', '310006', '310012'],
  Ningbo: ['315000', '315040'],

  // Brazil
  'Sao Paulo': ['01001-000', '01310-100', '04547-000'],
  Guarulhos: ['07010-000', '07110-000'],
  Campinas: ['13010-000', '13025-000'],
  'Sao Bernardo do Campo': ['09710-000', '09750-000'],
  'Rio de Janeiro': ['20010-000', '22021-001', '22640-100'],
  'Sao Goncalo': ['24440-000', '24445-000'],
  'Duque de Caxias': ['25010-000', '25070-000'],
  'Nova Iguacu': ['26210-000', '26255-000'],

  // South Africa
  Johannesburg: ['2000', '2001', '2196'],
  Pretoria: ['0001', '0002', '0083'],
  Soweto: ['1804', '1818'],
  Sandton: ['2196', '2146'],
  'Cape Town': ['8000', '8001', '7700'],
  Stellenbosch: ['7600', '7599'],
  George: ['6529', '6530'],
  Paarl: ['7646', '7620'],

  // Saudi Arabia
  Riyadh: ['11564', '12211', '12372'],
  'Al Kharj': ['16278', '11942'],
  Diriyah: ['13711', '13712'],
  Jeddah: ['21442', '23432', '23525'],
  Mecca: ['21955', '24231'],
  Taif: ['26513', '26521'],

  // Netherlands
  Amsterdam: ['1011', '1012', '1017', '1071'],
  Haarlem: ['2011', '2012', '2032'],
  Zaanstad: ['1501', '1506'],
  Haarlemmermeer: ['2131', '2132'],
  Rotterdam: ['3011', '3012', '3013'],
  'The Hague': ['2511', '2514', '2595'],
  Leiden: ['2311', '2312'],
  Delft: ['2611', '2628'],
};

// Disambiguate cities that share a name across multiple countries/states.
const CITY_ZIP_OVERRIDES = {
  'canada|london': ['N6A 1A1', 'N6B 1Z8', 'N6C 1T1'],
  'canada|richmond': ['V6X 1A1', 'V6Y 2A1'],
  'united states|vancouver': ['98660', '98661', '98682'],
  'united states|albany': ['12201', '12203', '12207'],
  'united states|springfield|massachusetts': ['01101', '01103', '01109'],
  'united states|columbus|ohio': ['43215', '43201', '43214'],
  'australia|albany': ['6330'],
};

const norm = (val) => String(val || '').trim().toLowerCase();
const isActiveItem = (item) => item?.status !== 'Inactive';
const uniqueSorted = (list) =>
  [...new Set(list.filter(Boolean))].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));

const ALL_CSC_COUNTRIES = Country.getAllCountries();

export const findCscCountry = (countryName) => {
  const target = norm(countryName);
  if (!target) return null;
  const alias = target === 'usa' ? 'us' : target === 'uk' ? 'gb' : target === 'uae' ? 'ae' : target;
  return (
    ALL_CSC_COUNTRIES.find((c) => norm(c.name) === alias || norm(c.isoCode) === alias) ||
    null
  );
};

export const findCscState = (countryName, stateName) => {
  const cscCountry = findCscCountry(countryName);
  const target = norm(stateName);
  if (!cscCountry || !target) return null;
  return (
    State.getStatesOfCountry(cscCountry.isoCode).find(
      (s) => norm(s.name) === target || norm(s.isoCode) === target
    ) || null
  );
};

export const getLocationCountryIso = (countryName) => findCscCountry(countryName)?.isoCode || '';
export const getLocationStateIso = (countryName, stateName) =>
  findCscState(countryName, stateName)?.isoCode || '';

export const getMasterCountryNames = (masterCountries = []) =>
  uniqueSorted(masterCountries.filter(isActiveItem).map((c) => c.name));

export const getMasterStateNames = (countryName, masterStates = []) => {
  const target = norm(countryName);
  if (!target) return [];
  return uniqueSorted(
    masterStates
      .filter((s) => isActiveItem(s) && norm(s.country) === target)
      .map((s) => s.name)
  );
};

export const getMasterCityNames = (stateName, masterCities = []) => {
  const stateTarget = norm(stateName);
  if (!stateTarget) return [];
  return uniqueSorted(
    masterCities
      .filter((c) => isActiveItem(c) && norm(c.district || c.state) === stateTarget)
      .map((c) => c.name)
  );
};

export const resolveLocationFromMasters = (
  { country = '', state = '', city = '', zip = '' } = {},
  { countries = [], states = [], cities = [] } = {}
) => {
  const countryNames = getMasterCountryNames(countries);
  const rawCountry = String(country || '').trim();
  const matchedCountry = countryNames.find((name) => norm(name) === norm(rawCountry));
  const resolvedCountry = matchedCountry || rawCountry;

  if (!resolvedCountry) {
    return { country: '', state: '', city: '', zip: '' };
  }

  const stateNames = getMasterStateNames(resolvedCountry, states);
  const rawState = String(state || '').trim();
  const matchedState = rawState ? stateNames.find((name) => norm(name) === norm(rawState)) : '';
  const resolvedState = rawState ? matchedState || rawState : stateNames[0] || '';

  const cityNames = getMasterCityNames(resolvedState, cities);
  const rawCity = String(city || '').trim();
  const matchedCity = rawCity ? cityNames.find((name) => norm(name) === norm(rawCity)) : '';
  const resolvedCity = rawCity ? matchedCity || rawCity : cityNames[0] || '';

  const rawZip = String(zip || '').trim();
  const resolvedZip = rawZip || getDefaultZip(resolvedCity, resolvedCountry, resolvedState);

  return {
    country: resolvedCountry,
    state: resolvedState,
    city: resolvedCity,
    zip: resolvedZip,
  };
};

export const getDefaultMasterLocation = ({ countries = [], states = [], cities = [] } = {}) => {
  const countryNames = getMasterCountryNames(countries);
  const country = countryNames.find((name) => norm(name) === 'india') || countryNames[0] || '';
  if (!country) {
    return { country: '', state: '', city: '', zip: '', currency: 'INR' };
  }

  const stateNames = getMasterStateNames(country, states);
  const state =
    (norm(country) === 'india' && stateNames.find((name) => norm(name) === 'delhi')) ||
    stateNames[0] ||
    '';

  const cityNames = getMasterCityNames(state, cities);
  const city =
    (norm(state) === 'delhi' && cityNames.find((name) => norm(name) === 'new delhi')) ||
    cityNames[0] ||
    '';

  const zip = getDefaultZip(city, country, state);
  const currency = norm(country) === 'india' ? 'INR' : findCountry(country)?.currency || 'USD';

  return { country, state, city, zip, currency };
};

export const getAllCountryNames = (masterCountries = []) =>
  uniqueSorted([
    ...ALL_CSC_COUNTRIES.map((c) => c.name),
    ...COUNTRY_DATA.map((c) => c.name),
    ...masterCountries.filter(isActiveItem).map((c) => c.name),
  ]);

export const getAllStateNames = (countryName, masterStates = []) => {
  const target = norm(countryName);
  if (!target) return [];
  const staticCountry = COUNTRY_DATA.find((c) => norm(c.name) === target);
  const cscCountry = findCscCountry(countryName);
  const cscStates = cscCountry ? State.getStatesOfCountry(cscCountry.isoCode).map((s) => s.name) : [];
  const customStates = masterStates
    .filter((s) => isActiveItem(s) && norm(s.country) === target)
    .map((s) => s.name);

  return uniqueSorted([
    ...cscStates,
    ...(staticCountry?.states.map((s) => s.name) || []),
    ...customStates,
  ]);
};

export const getAllCityNames = (countryName, stateName, masterCities = []) => {
  const countryTarget = norm(countryName);
  if (!countryTarget) return [];
  const stateTarget = norm(stateName);

  const staticCountry = COUNTRY_DATA.find((c) => norm(c.name) === countryTarget);
  const staticCities = stateTarget
    ? staticCountry?.states.find((s) => norm(s.name) === stateTarget)?.cities || []
    : staticCountry?.states.flatMap((s) => s.cities) || [];

  const cscCountry = findCscCountry(countryName);
  let cscCities = [];
  if (cscCountry) {
    if (stateTarget) {
      const cscState = findCscState(countryName, stateName);
      if (cscState) {
        cscCities = City.getCitiesOfState(cscCountry.isoCode, cscState.isoCode).map((c) => c.name);
      } else if (State.getStatesOfCountry(cscCountry.isoCode).length === 0) {
        cscCities = City.getCitiesOfCountry(cscCountry.isoCode).map((c) => c.name);
      }
    } else if (State.getStatesOfCountry(cscCountry.isoCode).length === 0) {
      cscCities = City.getCitiesOfCountry(cscCountry.isoCode).map((c) => c.name);
    } else {
      cscCities = City.getCitiesOfCountry(cscCountry.isoCode).map((c) => c.name);
    }
  }

  const customCities = stateTarget
    ? masterCities.filter((c) => isActiveItem(c) && norm(c.district) === stateTarget).map((c) => c.name)
    : [];

  return uniqueSorted([...cscCities, ...staticCities, ...customCities]);
};

// --- Cascading dropdown lists (Country -> State -> City) ---
const sameCountry = (a, b) => {
  const iso = findCscCountry(a)?.isoCode;
  return iso ? iso === findCscCountry(b)?.isoCode : norm(a) === norm(b);
};

const uniqueNames = (names) => {
  const byKey = new Map();
  for (const name of names) {
    const key = norm(name);
    if (key && !byKey.has(key)) byKey.set(key, name.trim());
  }
  return [...byKey.values()].sort((a, b) => a.localeCompare(b));
};

// The library splits the UK into ~250 councils; forms offer its four nations instead.
const getUkNations = () => COUNTRY_DATA.find((c) => c.name === 'United Kingdom').states;

/** States of one country only: library states plus the Admin State master. */
export const getStateOptions = (countryName, masterStates = []) => {
  if (!norm(countryName)) return [];
  const iso = findCscCountry(countryName)?.isoCode;
  let libraryStates = [];
  if (iso) libraryStates = iso === 'GB' ? getUkNations() : State.getStatesOfCountry(iso);

  return uniqueNames([
    ...libraryStates.map((s) => s.name),
    ...masterStates
      .filter((s) => isActiveItem(s) && sameCountry(s.country, countryName))
      .map((s) => s.name),
  ]);
};

/** Cities of one state only (of the whole country when it has no states). */
export const getCityOptions = (countryName, stateName, { states = [], cities = [] } = {}) => {
  if (!norm(countryName)) return [];
  const hasStates = getStateOptions(countryName, states).length > 0;
  if (hasStates && !norm(stateName)) return [];

  const iso = findCscCountry(countryName)?.isoCode;
  let libraryCities = [];
  if (iso && !hasStates) {
    libraryCities = City.getCitiesOfCountry(iso) || [];
  } else if (iso) {
    const cscState = findCscState(countryName, stateName);
    if (cscState) libraryCities = City.getCitiesOfState(iso, cscState.isoCode);
  }
  const nation = iso === 'GB' ? getUkNations().find((s) => norm(s.name) === norm(stateName)) : null;

  // The City master stores a city's state in its `district` field.
  const parent = norm(hasStates ? stateName : countryName);

  return uniqueNames([
    ...libraryCities.map((c) => c.name),
    ...(nation?.cities || []),
    ...cities.filter((c) => isActiveItem(c) && norm(c.district) === parent).map((c) => c.name),
  ]);
};

export const findCountry = (countryName) => {
  const target = norm(countryName);
  if (!target) return null;
  const staticMatch = COUNTRY_DATA.find((c) => norm(c.name) === target);
  if (staticMatch) return staticMatch;

  const cscMatch = findCscCountry(countryName);
  if (!cscMatch) return null;
  const cscStates = State.getStatesOfCountry(cscMatch.isoCode);
  return {
    name: cscMatch.name,
    code: cscMatch.phonecode ? `+${String(cscMatch.phonecode).replace(/^\+/, '')}` : '',
    currency: cscMatch.currency || 'USD',
    states: cscStates.map((s) => ({ name: s.name, cities: [] })),
  };
};

export const getStatesForCountry = (countryName) => {
  const names = getAllStateNames(countryName);
  return names.map((name) => ({
    name,
    cities: getAllCityNames(countryName, name),
  }));
};

export const findState = (countryName, stateName) => {
  const target = norm(stateName);
  if (!target) return null;
  const matchedName = getAllStateNames(countryName).find((name) => norm(name) === target);
  if (!matchedName) return null;
  return { name: matchedName, cities: getAllCityNames(countryName, matchedName) };
};

export const getCitiesForState = (countryName, stateName) => getAllCityNames(countryName, stateName);

export const findCityName = (cityName, countryName = '', stateName = '') => {
  const target = norm(cityName);
  if (!target) return '';

  const scopedCities = getAllCityNames(countryName, stateName);
  const scopedMatch = scopedCities.find((c) => norm(c) === target);
  if (scopedMatch) return scopedMatch;

  const mapKey = Object.keys(CITY_ZIP_MAP).find((k) => norm(k) === target);
  return mapKey || '';
};

export const getZipsForCity = (cityName, countryName = '', stateName = '') => {
  const cityKey = norm(cityName);
  if (!cityKey) return [];

  const countryKey = norm(countryName);
  const stateKey = norm(stateName);

  if (countryKey && stateKey && CITY_ZIP_OVERRIDES[`${countryKey}|${cityKey}|${stateKey}`]) {
    return CITY_ZIP_OVERRIDES[`${countryKey}|${cityKey}|${stateKey}`];
  }
  if (countryKey && CITY_ZIP_OVERRIDES[`${countryKey}|${cityKey}`]) {
    return CITY_ZIP_OVERRIDES[`${countryKey}|${cityKey}`];
  }

  const matchedKey = Object.keys(CITY_ZIP_MAP).find((k) => norm(k) === cityKey);
  return matchedKey ? CITY_ZIP_MAP[matchedKey] : [];
};

export const getDefaultState = (countryName) => {
  const states = getStatesForCountry(countryName);
  return states[0]?.name || '';
};

export const getDefaultCity = (countryName, stateName) => {
  const state = findState(countryName, stateName);
  if (state) return state.cities[0] || '';
  const states = getStatesForCountry(countryName);
  return states[0]?.cities[0] || '';
};

export const getDefaultZip = (cityName, countryName = '', stateName = '') => {
  const zips = getZipsForCity(cityName, countryName, stateName);
  return zips[0] || '';
};

/**
 * Resolve State, City, and ZIP Code defaults from Country -> State -> City.
 * Preserves any explicitly provided non-empty value while filling missing
 * downstream fields from the parent selection.
 */
export const resolveLocationDefaults = ({ country = '', state = '', city = '', zip = '' } = {}) => {
  const matchedCountry = findCountry(country);
  const resolvedCountry = matchedCountry ? matchedCountry.name : (country || '').trim();

  if (!resolvedCountry) {
    return { country: '', state: '', city: '', zip: '' };
  }

  const matchedState = state ? findState(resolvedCountry, state) : null;
  const resolvedState = (state || '').trim()
    ? (matchedState ? matchedState.name : state.trim())
    : getDefaultState(resolvedCountry);

  const resolvedCity = (city || '').trim()
    ? (findCityName(city, resolvedCountry, resolvedState) || city.trim())
    : getDefaultCity(resolvedCountry, resolvedState);

  const resolvedZip = (zip || '').trim()
    ? zip.trim()
    : getDefaultZip(resolvedCity, resolvedCountry, resolvedState);

  return {
    country: resolvedCountry,
    state: resolvedState,
    city: resolvedCity,
    zip: resolvedZip,
  };
};
