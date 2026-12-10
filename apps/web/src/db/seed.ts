import { db } from './dexie';
import { createDefaultSettings, DEFAULT_LOGO_SVG, LEGACY_TEAL_LOGO_SVG } from './defaults';
import type {
  BatchRecord,
  Customer,
  CustomerLedgerEntry,
  DrugSchedule,
  ExpenseRecord,
  ItemMaster,
  StockMovement,
} from '@medpulse/shared';

interface SeedMedicineSpec {
  id: string;
  name: string;
  composition: string;
  manufacturer: string;
  category: string;
  hsn: string;
  gstBps: number;
  schedule: DrugSchedule;
  packSize: number;
  packUnit: string;
  looseUnit: string;
  rack: string;
  mrpPaise: number;
  ptrPaise: number;
  defaultDiscBps: number;
  barcode: string;
  refrigerated?: boolean;
  nonReturnable?: boolean;
  nearExpiry?: boolean;
  includeExpiredBatch?: boolean;
  lowStock?: boolean;
  outOfStock?: boolean;
}

function addDaysIso(base: Date, days: number): { iso: string; display: string } {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + days);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const yy = String(yyyy).slice(-2);
  return {
    iso: `${yyyy}-${mm}-${dd}`,
    display: `${mm}/${yy}`,
  };
}

const MEDICINES: SeedMedicineSpec[] = [
  // First 5 align with the Golden Fixture medicines
  {
    id: 'item-01',
    name: 'Augmentin 625 Duo Tablet',
    composition: 'Amoxycillin 500mg + Clavulanic Acid 125mg',
    manufacturer: 'GSK',
    category: 'Antibiotic',
    hsn: '300410',
    gstBps: 1200,
    schedule: 'H',
    packSize: 10,
    packUnit: 'Strip',
    looseUnit: 'Tab',
    rack: 'Rack B-4',
    mrpPaise: 22350,
    ptrPaise: 16200,
    defaultDiscBps: 1000,
    barcode: '8901234500011',
  },
  {
    id: 'item-02',
    name: 'Pan-D Capsule (SR)',
    composition: 'Pantoprazole 40mg + Domperidone 30mg',
    manufacturer: 'Alkem Lab',
    category: 'Gastro',
    hsn: '300490',
    gstBps: 1200,
    schedule: 'H',
    packSize: 15,
    packUnit: 'Strip',
    looseUnit: 'Cap',
    rack: 'Rack A-1',
    mrpPaise: 19900,
    ptrPaise: 13800,
    defaultDiscBps: 1500,
    barcode: '8901234500028',
    nearExpiry: true,
  },
  {
    id: 'item-03',
    name: 'Telma 40mg Tablet',
    composition: 'Telmisartan IP 40mg',
    manufacturer: 'Glenmark',
    category: 'Cardiac',
    hsn: '300490',
    gstBps: 1200,
    schedule: 'H',
    packSize: 15,
    packUnit: 'Strip',
    looseUnit: 'Tab',
    rack: 'Rack C-2',
    mrpPaise: 14850,
    ptrPaise: 10500,
    defaultDiscBps: 1200,
    barcode: '8901234500035',
  },
  {
    id: 'item-04',
    name: 'Calpol 650mg Tablet',
    composition: 'Paracetamol IP 650mg',
    manufacturer: 'GSK Consumer',
    category: 'Analgesic',
    hsn: '300490',
    gstBps: 1200,
    schedule: 'OTC',
    packSize: 15,
    packUnit: 'Strip',
    looseUnit: 'Tab',
    rack: 'Rack E-1',
    mrpPaise: 3350,
    ptrPaise: 2250,
    defaultDiscBps: 0,
    barcode: '8901234500042',
  },
  {
    id: 'item-05',
    name: 'Cetirizine 10mg Tablet (Cetzine)',
    composition: 'Cetirizine Dihydrochloride IP 10mg',
    manufacturer: 'Dr. Reddys',
    category: 'Antihistamine',
    hsn: '300490',
    gstBps: 500,
    schedule: 'OTC',
    packSize: 10,
    packUnit: 'Strip',
    looseUnit: 'Tab',
    rack: 'Rack E-3',
    mrpPaise: 2150,
    ptrPaise: 1400,
    defaultDiscBps: 500,
    barcode: '8901234500059',
  },
  // Additional 55 realistic Indian medicines across GST slabs & schedules
  { id: 'item-06', name: 'Dolo 650mg Tablet', composition: 'Paracetamol 650mg', manufacturer: 'Micro Labs', category: 'Analgesic', hsn: '300490', gstBps: 1200, schedule: 'OTC', packSize: 15, packUnit: 'Strip', looseUnit: 'Tab', rack: 'Rack E-1', mrpPaise: 3420, ptrPaise: 2300, defaultDiscBps: 500, barcode: '8901234500066' },
  { id: 'item-07', name: 'Azithral 500mg Tablet', composition: 'Azithromycin IP 500mg', manufacturer: 'Alembic', category: 'Antibiotic', hsn: '300420', gstBps: 1200, schedule: 'H', packSize: 5, packUnit: 'Strip', looseUnit: 'Tab', rack: 'Rack B-2', mrpPaise: 13100, ptrPaise: 9400, defaultDiscBps: 1000, barcode: '8901234500073', includeExpiredBatch: true },
  { id: 'item-08', name: 'Monocef-O 200 Tablet', composition: 'Cefpodoxime Proxetil 200mg', manufacturer: 'Aristo', category: 'Antibiotic', hsn: '300420', gstBps: 1200, schedule: 'H', packSize: 10, packUnit: 'Strip', looseUnit: 'Tab', rack: 'Rack B-3', mrpPaise: 16500, ptrPaise: 11800, defaultDiscBps: 1000, barcode: '8901234500080' },
  { id: 'item-09', name: 'Montair LC Tablet', composition: 'Montelukast 10mg + Levocetirizine 5mg', manufacturer: 'Cipla', category: 'Respiratory', hsn: '300490', gstBps: 1200, schedule: 'H', packSize: 15, packUnit: 'Strip', looseUnit: 'Tab', rack: 'Rack D-1', mrpPaise: 23800, ptrPaise: 17100, defaultDiscBps: 1000, barcode: '8901234500097' },
  { id: 'item-10', name: 'Pantocid DSR Capsule', composition: 'Pantoprazole 40mg + Domperidone 30mg', manufacturer: 'Sun Pharma', category: 'Gastro', hsn: '300490', gstBps: 1200, schedule: 'H', packSize: 15, packUnit: 'Strip', looseUnit: 'Cap', rack: 'Rack A-2', mrpPaise: 21500, ptrPaise: 15000, defaultDiscBps: 1000, barcode: '8901234500103' },
  { id: 'item-11', name: 'Glycomet-GP 1 Tablet', composition: 'Glimepiride 1mg + Metformin 500mg SR', manufacturer: 'USV', category: 'Diabetes', hsn: '300490', gstBps: 500, schedule: 'H', packSize: 15, packUnit: 'Strip', looseUnit: 'Tab', rack: 'Rack C-4', mrpPaise: 14200, ptrPaise: 10200, defaultDiscBps: 1000, barcode: '8901234500110' },
  { id: 'item-12', name: 'Glycomet 500 SR Tablet', composition: 'Metformin Hydrochloride 500mg SR', manufacturer: 'USV', category: 'Diabetes', hsn: '300490', gstBps: 500, schedule: 'H', packSize: 20, packUnit: 'Strip', looseUnit: 'Tab', rack: 'Rack C-4', mrpPaise: 4600, ptrPaise: 3200, defaultDiscBps: 800, barcode: '8901234500127' },
  { id: 'item-13', name: 'Human Mixtard 30/70 Cartridge', composition: 'Biphasic Isophane Insulin 100IU/ml', manufacturer: 'Novo Nordisk', category: 'Diabetes', hsn: '300431', gstBps: 500, schedule: 'H', packSize: 1, packUnit: 'Cartridge', looseUnit: 'Cartridge', rack: 'Fridge-1', mrpPaise: 42800, ptrPaise: 33500, defaultDiscBps: 500, barcode: '8901234500134', refrigerated: true, nonReturnable: true },
  { id: 'item-14', name: 'Lantus SoloStar Pen 100IU', composition: 'Insulin Glargine 100IU/ml', manufacturer: 'Sanofi', category: 'Diabetes', hsn: '300431', gstBps: 500, schedule: 'H', packSize: 1, packUnit: 'Pen', looseUnit: 'Pen', rack: 'Fridge-1', mrpPaise: 64500, ptrPaise: 51000, defaultDiscBps: 500, barcode: '8901234500141', refrigerated: true, nonReturnable: true, nearExpiry: true },
  { id: 'item-15', name: 'Alprax 0.25mg Tablet', composition: 'Alprazolam IP 0.25mg', manufacturer: 'Torrent', category: 'CNS', hsn: '300490', gstBps: 1200, schedule: 'H1', packSize: 15, packUnit: 'Strip', looseUnit: 'Tab', rack: 'Safe-1', mrpPaise: 3400, ptrPaise: 2400, defaultDiscBps: 0, barcode: '8901234500158' },
  { id: 'item-16', name: 'Ultracet Tablet', composition: 'Tramadol 37.5mg + Paracetamol 325mg', manufacturer: 'Janssen', category: 'Pain', hsn: '300490', gstBps: 1200, schedule: 'H1', packSize: 15, packUnit: 'Strip', looseUnit: 'Tab', rack: 'Safe-1', mrpPaise: 23500, ptrPaise: 17500, defaultDiscBps: 0, barcode: '8901234500165' },
  { id: 'item-17', name: 'Corex DX Cough Syrup 100ml', composition: 'Chlorpheniramine 4mg + Dextromethorphan 10mg', manufacturer: 'Pfizer', category: 'Respiratory', hsn: '300490', gstBps: 1200, schedule: 'H1', packSize: 1, packUnit: 'Bottle', looseUnit: 'Bottle', rack: 'Rack D-3', mrpPaise: 14500, ptrPaise: 10400, defaultDiscBps: 500, barcode: '8901234500172' },
  { id: 'item-18', name: 'Zolfresh 10mg Tablet', composition: 'Zolpidem Tartrate 10mg', manufacturer: 'Abbott', category: 'CNS', hsn: '300490', gstBps: 1200, schedule: 'NARCOTIC', packSize: 10, packUnit: 'Strip', looseUnit: 'Tab', rack: 'Safe-2', mrpPaise: 11200, ptrPaise: 8200, defaultDiscBps: 0, barcode: '8901234500189' },
  { id: 'item-19', name: 'Ecosprin 75mg Tablet', composition: 'Aspirin IP 75mg', manufacturer: 'USV', category: 'Cardiac', hsn: '300490', gstBps: 1200, schedule: 'OTC', packSize: 14, packUnit: 'Strip', looseUnit: 'Tab', rack: 'Rack C-1', mrpPaise: 550, ptrPaise: 380, defaultDiscBps: 0, barcode: '8901234500196' },
  { id: 'item-20', name: 'Atorva 20mg Tablet', composition: 'Atorvastatin 20mg', manufacturer: 'Zydus', category: 'Cardiac', hsn: '300490', gstBps: 1200, schedule: 'H', packSize: 15, packUnit: 'Strip', looseUnit: 'Tab', rack: 'Rack C-2', mrpPaise: 21800, ptrPaise: 15400, defaultDiscBps: 1000, barcode: '8901234500202' },
  { id: 'item-21', name: 'Rosuvas 10mg Tablet', composition: 'Rosuvastatin 10mg', manufacturer: 'Sun Pharma', category: 'Cardiac', hsn: '300490', gstBps: 1200, schedule: 'H', packSize: 15, packUnit: 'Strip', looseUnit: 'Tab', rack: 'Rack C-3', mrpPaise: 26500, ptrPaise: 19200, defaultDiscBps: 1000, barcode: '8901234500219' },
  { id: 'item-22', name: 'Thyronorm 50mcg Tablet', composition: 'Levothyroxine Sodium 50mcg', manufacturer: 'Abbott', category: 'Endocrine', hsn: '300439', gstBps: 500, schedule: 'H', packSize: 120, packUnit: 'Bottle', looseUnit: 'Tab', rack: 'Rack C-5', mrpPaise: 18500, ptrPaise: 13600, defaultDiscBps: 800, barcode: '8901234500226' },
  { id: 'item-23', name: 'Shelcal 500mg Tablet', composition: 'Elemental Calcium 500mg + Vitamin D3 250IU', manufacturer: 'Torrent', category: 'Supplement', hsn: '300450', gstBps: 1200, schedule: 'OTC', packSize: 15, packUnit: 'Strip', looseUnit: 'Tab', rack: 'Rack F-1', mrpPaise: 14400, ptrPaise: 10100, defaultDiscBps: 1000, barcode: '8901234500233' },
  { id: 'item-24', name: 'Neurobion Forte Tablet', composition: 'Vitamin B1 + B6 + B12', manufacturer: 'Procter & Gamble', category: 'Supplement', hsn: '300450', gstBps: 1200, schedule: 'OTC', packSize: 30, packUnit: 'Strip', looseUnit: 'Tab', rack: 'Rack F-2', mrpPaise: 4200, ptrPaise: 3050, defaultDiscBps: 500, barcode: '8901234500240' },
  { id: 'item-25', name: 'Becosules Capsule', composition: 'B-Complex Forte with Vitamin C', manufacturer: 'Pfizer', category: 'Supplement', hsn: '300450', gstBps: 1200, schedule: 'OTC', packSize: 20, packUnit: 'Strip', looseUnit: 'Cap', rack: 'Rack F-2', mrpPaise: 5400, ptrPaise: 3900, defaultDiscBps: 500, barcode: '8901234500257' },
  { id: 'item-26', name: 'Limcee 500mg Chewable Tablet', composition: 'Ascorbic Acid 500mg', manufacturer: 'Abbott', category: 'Supplement', hsn: '300450', gstBps: 1200, schedule: 'OTC', packSize: 15, packUnit: 'Strip', looseUnit: 'Tab', rack: 'Rack F-3', mrpPaise: 2450, ptrPaise: 1750, defaultDiscBps: 0, barcode: '8901234500264' },
  { id: 'item-27', name: 'Zincovit Tablet', composition: 'Multivitamin + Multimineral + Grape Seed', manufacturer: 'Apex Lab', category: 'Supplement', hsn: '210690', gstBps: 1800, schedule: 'OTC', packSize: 15, packUnit: 'Strip', looseUnit: 'Tab', rack: 'Rack F-3', mrpPaise: 10500, ptrPaise: 7600, defaultDiscBps: 1000, barcode: '8901234500271' },
  { id: 'item-28', name: 'Electral ORS Powder 21.8g', composition: 'WHO Oral Rehydration Salts', manufacturer: 'FDC', category: 'Hydration', hsn: '300490', gstBps: 500, schedule: 'OTC', packSize: 1, packUnit: 'Sachet', looseUnit: 'Sachet', rack: 'Rack E-4', mrpPaise: 2200, ptrPaise: 1550, defaultDiscBps: 0, barcode: '8901234500288' },
  { id: 'item-29', name: 'Digene Gel Mint 200ml', composition: 'Magnesium Hydroxide + Simethicone', manufacturer: 'Abbott', category: 'Gastro', hsn: '300490', gstBps: 1200, schedule: 'OTC', packSize: 1, packUnit: 'Bottle', looseUnit: 'Bottle', rack: 'Rack A-4', mrpPaise: 15800, ptrPaise: 11200, defaultDiscBps: 500, barcode: '8901234500295' },
  { id: 'item-30', name: 'Cremaffin Plus Syrup 225ml', composition: 'Liquid Paraffin + Milk of Magnesia + Sodium Picosulfate', manufacturer: 'Abbott', category: 'Gastro', hsn: '300490', gstBps: 1200, schedule: 'OTC', packSize: 1, packUnit: 'Bottle', looseUnit: 'Bottle', rack: 'Rack A-4', mrpPaise: 26800, ptrPaise: 19500, defaultDiscBps: 500, barcode: '8901234500301' },
  { id: 'item-31', name: 'Combiflam Tablet', composition: 'Ibuprofen 400mg + Paracetamol 325mg', manufacturer: 'Sanofi', category: 'Analgesic', hsn: '300490', gstBps: 1200, schedule: 'H', packSize: 20, packUnit: 'Strip', looseUnit: 'Tab', rack: 'Rack E-2', mrpPaise: 4600, ptrPaise: 3300, defaultDiscBps: 500, barcode: '8901234500318' },
  { id: 'item-32', name: 'Zerodol-SP Tablet', composition: 'Aceclofenac 100mg + Paracetamol 325mg + Serratiopeptidase 15mg', manufacturer: 'Ipca', category: 'Pain', hsn: '300490', gstBps: 1200, schedule: 'H', packSize: 10, packUnit: 'Strip', looseUnit: 'Tab', rack: 'Rack E-2', mrpPaise: 12800, ptrPaise: 9100, defaultDiscBps: 1000, barcode: '8901234500325' },
  { id: 'item-33', name: 'Volini Pain Relief Spray 60g', composition: 'Diclofenac Diethylamine + Methyl Salicylate', manufacturer: 'Sun Pharma', category: 'Topical', hsn: '300490', gstBps: 1200, schedule: 'OTC', packSize: 1, packUnit: 'Can', looseUnit: 'Can', rack: 'Rack G-1', mrpPaise: 21500, ptrPaise: 15800, defaultDiscBps: 500, barcode: '8901234500332' },
  { id: 'item-34', name: 'Betadine Ointment 20g', composition: 'Povidone-Iodine IP 5% w/w', manufacturer: 'Win-Medicare', category: 'Antiseptic', hsn: '300490', gstBps: 1200, schedule: 'OTC', packSize: 1, packUnit: 'Tube', looseUnit: 'Tube', rack: 'Rack G-2', mrpPaise: 12600, ptrPaise: 9200, defaultDiscBps: 500, barcode: '8901234500349' },
  { id: 'item-35', name: 'Soframycin Skin Cream 30g', composition: 'Framycetin Sulphate 1% w/w', manufacturer: 'Sanofi', category: 'Topical', hsn: '300420', gstBps: 1200, schedule: 'OTC', packSize: 1, packUnit: 'Tube', looseUnit: 'Tube', rack: 'Rack G-2', mrpPaise: 5800, ptrPaise: 4200, defaultDiscBps: 0, barcode: '8901234500356' },
  { id: 'item-36', name: 'Candid-B Cream 20g', composition: 'Clotrimazole 1% + Beclomethasone 0.025%', manufacturer: 'Glenmark', category: 'Dermatology', hsn: '300490', gstBps: 1200, schedule: 'H', packSize: 1, packUnit: 'Tube', looseUnit: 'Tube', rack: 'Rack G-3', mrpPaise: 15200, ptrPaise: 11000, defaultDiscBps: 1000, barcode: '8901234500363' },
  { id: 'item-37', name: 'Otrivin Oxy Fast Relief Nasal Spray', composition: 'Oxymetazoline Hydrochloride 0.05%', manufacturer: 'Haleon', category: 'ENT', hsn: '300490', gstBps: 1200, schedule: 'OTC', packSize: 1, packUnit: 'Bottle', looseUnit: 'Bottle', rack: 'Rack D-4', mrpPaise: 10800, ptrPaise: 7800, defaultDiscBps: 500, barcode: '8901234500370' },
  { id: 'item-38', name: 'Refresh Tears Eye Drops 10ml', composition: 'Carboxymethylcellulose Sodium 0.5%', manufacturer: 'Allergan', category: 'Ophthalmic', hsn: '300490', gstBps: 1200, schedule: 'OTC', packSize: 1, packUnit: 'Drop', looseUnit: 'Drop', rack: 'Rack D-5', mrpPaise: 16200, ptrPaise: 11900, defaultDiscBps: 500, barcode: '8901234500387' },
  { id: 'item-39', name: 'Asthalin 100mcg Inhaler', composition: 'Salbutamol Sulphate 100mcg', manufacturer: 'Cipla', category: 'Respiratory', hsn: '300490', gstBps: 1200, schedule: 'H', packSize: 1, packUnit: 'Inhaler', looseUnit: 'Inhaler', rack: 'Rack D-2', mrpPaise: 16800, ptrPaise: 12500, defaultDiscBps: 500, barcode: '8901234500394' },
  { id: 'item-40', name: 'Budecort 200mcg Inhaler', composition: 'Budesonide 200mcg', manufacturer: 'Cipla', category: 'Respiratory', hsn: '300432', gstBps: 1200, schedule: 'H', packSize: 1, packUnit: 'Inhaler', looseUnit: 'Inhaler', rack: 'Rack D-2', mrpPaise: 38200, ptrPaise: 28900, defaultDiscBps: 500, barcode: '8901234500400', lowStock: true },
  { id: 'item-41', name: 'Ciplox 500mg Tablet', composition: 'Ciprofloxacin IP 500mg', manufacturer: 'Cipla', category: 'Antibiotic', hsn: '300490', gstBps: 1200, schedule: 'H', packSize: 10, packUnit: 'Strip', looseUnit: 'Tab', rack: 'Rack B-1', mrpPaise: 4800, ptrPaise: 3400, defaultDiscBps: 1000, barcode: '8901234500417' },
  { id: 'item-42', name: 'Taxim-O 200mg Tablet', composition: 'Cefixime IP 200mg', manufacturer: 'Alkem', category: 'Antibiotic', hsn: '300420', gstBps: 1200, schedule: 'H', packSize: 10, packUnit: 'Strip', looseUnit: 'Tab', rack: 'Rack B-3', mrpPaise: 11800, ptrPaise: 8400, defaultDiscBps: 1000, barcode: '8901234500424' },
  { id: 'item-43', name: 'Omez 20mg Capsule', composition: 'Omeprazole IP 20mg', manufacturer: 'Dr. Reddys', category: 'Gastro', hsn: '300490', gstBps: 1200, schedule: 'H', packSize: 20, packUnit: 'Strip', looseUnit: 'Cap', rack: 'Rack A-2', mrpPaise: 5900, ptrPaise: 4200, defaultDiscBps: 1000, barcode: '8901234500431' },
  { id: 'item-44', name: 'Rantac 150mg Tablet', composition: 'Ranitidine IP 150mg', manufacturer: 'J.B. Chemicals', category: 'Gastro', hsn: '300490', gstBps: 1200, schedule: 'H', packSize: 30, packUnit: 'Strip', looseUnit: 'Tab', rack: 'Rack A-3', mrpPaise: 4400, ptrPaise: 3100, defaultDiscBps: 500, barcode: '8901234500448' },
  { id: 'item-45', name: 'Allegra 120mg Tablet', composition: 'Fexofenadine Hydrochloride 120mg', manufacturer: 'Sanofi', category: 'Antihistamine', hsn: '300490', gstBps: 1200, schedule: 'H', packSize: 10, packUnit: 'Strip', looseUnit: 'Tab', rack: 'Rack E-3', mrpPaise: 22900, ptrPaise: 16900, defaultDiscBps: 1000, barcode: '8901234500455' },
  { id: 'item-46', name: 'Avil 25mg Tablet', composition: 'Pheniramine Maleate 25mg', manufacturer: 'Sanofi', category: 'Antihistamine', hsn: '300490', gstBps: 1200, schedule: 'OTC', packSize: 15, packUnit: 'Strip', looseUnit: 'Tab', rack: 'Rack E-3', mrpPaise: 1200, ptrPaise: 850, defaultDiscBps: 0, barcode: '8901234500462' },
  { id: 'item-47', name: 'Benadryl Cough Formula 150ml', composition: 'Diphenhydramine + Ammonium Chloride', manufacturer: 'Johnson & Johnson', category: 'Respiratory', hsn: '300490', gstBps: 1200, schedule: 'OTC', packSize: 1, packUnit: 'Bottle', looseUnit: 'Bottle', rack: 'Rack D-3', mrpPaise: 13900, ptrPaise: 10100, defaultDiscBps: 500, barcode: '8901234500479' },
  { id: 'item-48', name: 'Ascoril LS Syrup 100ml', composition: 'Ambroxol + Levosalbutamol + Guaiphenesin', manufacturer: 'Glenmark', category: 'Respiratory', hsn: '300490', gstBps: 1200, schedule: 'H', packSize: 1, packUnit: 'Bottle', looseUnit: 'Bottle', rack: 'Rack D-3', mrpPaise: 12800, ptrPaise: 9100, defaultDiscBps: 1000, barcode: '8901234500486', nearExpiry: true },
  { id: 'item-49', name: 'Crocin Advance 500mg Tablet', composition: 'Paracetamol 500mg Optizorb', manufacturer: 'Haleon', category: 'Analgesic', hsn: '300490', gstBps: 1200, schedule: 'OTC', packSize: 20, packUnit: 'Strip', looseUnit: 'Tab', rack: 'Rack E-1', mrpPaise: 2200, ptrPaise: 1550, defaultDiscBps: 0, barcode: '8901234500493' },
  { id: 'item-50', name: 'Saridon Headache Tablet', composition: 'Propyphenazone + Paracetamol + Caffeine', manufacturer: 'Bayer', category: 'Analgesic', hsn: '300490', gstBps: 1200, schedule: 'OTC', packSize: 10, packUnit: 'Strip', looseUnit: 'Tab', rack: 'Rack E-1', mrpPaise: 4600, ptrPaise: 3300, defaultDiscBps: 0, barcode: '8901234500509' },
  { id: 'item-51', name: 'Accu-Chek Active Strips 50s', composition: 'Blood Glucose Test Strips', manufacturer: 'Roche', category: 'Diagnostics', hsn: '382200', gstBps: 1200, schedule: 'OTC', packSize: 1, packUnit: 'Box', looseUnit: 'Box', rack: 'Rack H-1', mrpPaise: 99900, ptrPaise: 78000, defaultDiscBps: 500, barcode: '8901234500516' },
  { id: 'item-52', name: 'Dettol Antiseptic Liquid 250ml', composition: 'Chloroxylenol IP 4.8% w/v', manufacturer: 'Reckitt', category: 'Antiseptic', hsn: '300490', gstBps: 1200, schedule: 'OTC', packSize: 1, packUnit: 'Bottle', looseUnit: 'Bottle', rack: 'Rack G-1', mrpPaise: 14500, ptrPaise: 10800, defaultDiscBps: 0, barcode: '8901234500523' },
  { id: 'item-53', name: 'Hansaplast Cotton Bandage Roll', composition: 'Sterile Cotton Crepe Bandage 10cm', manufacturer: 'Beiersdorf', category: 'Surgical', hsn: '300590', gstBps: 1200, schedule: 'OTC', packSize: 1, packUnit: 'Roll', looseUnit: 'Roll', rack: 'Rack H-2', mrpPaise: 8500, ptrPaise: 5900, defaultDiscBps: 0, barcode: '8901234500530' },
  { id: 'item-54', name: '3M Micropore Surgical Tape 1"', composition: 'Hypoallergenic Paper Tape', manufacturer: '3M Health', category: 'Surgical', hsn: '300510', gstBps: 1200, schedule: 'OTC', packSize: 1, packUnit: 'Roll', looseUnit: 'Roll', rack: 'Rack H-2', mrpPaise: 9000, ptrPaise: 6200, defaultDiscBps: 0, barcode: '8901234500547' },
  { id: 'item-55', name: 'N95 Respirator Mask (Pack of 1)', composition: '5-Layer Particulate Respirator', manufacturer: 'Venus', category: 'Surgical', hsn: '630790', gstBps: 500, schedule: 'OTC', packSize: 1, packUnit: 'Pcs', looseUnit: 'Pcs', rack: 'Rack H-3', mrpPaise: 9500, ptrPaise: 5500, defaultDiscBps: 1000, barcode: '8901234500554' },
  { id: 'item-56', name: 'Ensure Vanilla Nutrition 400g', composition: 'Complete Balanced Nutrition Powder', manufacturer: 'Abbott', category: 'Nutrition', hsn: '210690', gstBps: 1800, schedule: 'OTC', packSize: 1, packUnit: 'Jar', looseUnit: 'Jar', rack: 'Rack H-4', mrpPaise: 73500, ptrPaise: 59500, defaultDiscBps: 500, barcode: '8901234500561' },
  { id: 'item-57', name: 'Protinex Original Tin 250g', composition: 'Hydrolysed Soy & Milk Protein', manufacturer: 'Danone', category: 'Nutrition', hsn: '210690', gstBps: 1800, schedule: 'OTC', packSize: 1, packUnit: 'Tin', looseUnit: 'Tin', rack: 'Rack H-4', mrpPaise: 41000, ptrPaise: 32800, defaultDiscBps: 500, barcode: '8901234500578' },
  { id: 'item-58', name: 'Omron Digital Thermometer', composition: 'Flexible Tip Clinical Thermometer', manufacturer: 'Omron', category: 'Devices', hsn: '902511', gstBps: 1800, schedule: 'OTC', packSize: 1, packUnit: 'Unit', looseUnit: 'Unit', rack: 'Rack H-1', mrpPaise: 31000, ptrPaise: 22500, defaultDiscBps: 500, barcode: '8901234500585' },
  { id: 'item-59', name: 'Human Albumin 20% 100ml IV', composition: 'Human Albumin Solution IP 20%', manufacturer: 'Reliance Life', category: 'Critical Care', hsn: '300212', gstBps: 0, schedule: 'H', packSize: 1, packUnit: 'Vial', looseUnit: 'Vial', rack: 'Fridge-2', mrpPaise: 485000, ptrPaise: 390000, defaultDiscBps: 0, barcode: '8901234500592', refrigerated: true, nonReturnable: true, lowStock: true },
  { id: 'item-60', name: 'Factor VIII Lyophilized 500IU', composition: 'Antihemophilic Factor VIII', manufacturer: 'Baxter', category: 'Critical Care', hsn: '300215', gstBps: 0, schedule: 'H', packSize: 1, packUnit: 'Vial', looseUnit: 'Vial', rack: 'Fridge-2', mrpPaise: 890000, ptrPaise: 720000, defaultDiscBps: 0, barcode: '8901234500608', refrigerated: true, nonReturnable: true, outOfStock: true },
];

export async function ensureDatabaseSeeded(): Promise<void> {
  const defaultSettings = createDefaultSettings();
  const existingSettings = await db.settings.get('default');
  if (!existingSettings) {
    await db.settings.put(defaultSettings);
  } else if (
    existingSettings.profile.logoDataUrl === undefined ||
    existingSettings.profile.logoDataUrl === LEGACY_TEAL_LOGO_SVG
  ) {
    await db.settings.put({
      ...existingSettings,
      profile: {
        ...existingSettings.profile,
        logoDataUrl: DEFAULT_LOGO_SVG,
      },
    });
  }
}

export async function seedDemoFixturesForTests(): Promise<void> {
  await ensureDatabaseSeeded();
  const existingSettings = await db.settings.get('default');
  const defaultSettings = createDefaultSettings();

  const itemCount = await db.items.count();
  if (itemCount > 0) return;

  const now = new Date();
  const nowIso = now.toISOString();
  const settings = existingSettings ?? createDefaultSettings();
  const pharmacyId = settings.pharmacyId;
  const counterId = settings.counterId;

  const items: ItemMaster[] = [];
  const batches: BatchRecord[] = [];
  const movements: StockMovement[] = [];

  MEDICINES.forEach((spec, idx) => {
    items.push({
      id: spec.id,
      pharmacyId,
      name: spec.name,
      composition: spec.composition,
      manufacturer: spec.manufacturer,
      category: spec.category,
      hsnCode: spec.hsn,
      gstRateBps: spec.gstBps,
      schedule: spec.schedule,
      packSize: spec.packSize,
      packUnitLabel: spec.packUnit,
      looseUnitLabel: spec.looseUnit,
      barcodes: [spec.barcode],
      rackLocation: spec.rack,
      reorderLevelUnits: spec.packSize * 3,
      defaultDiscountBps: spec.defaultDiscBps,
      isRefrigerated: Boolean(spec.refrigerated),
      isNonReturnable: Boolean(spec.nonReturnable),
      isActive: true,
      updatedAt: nowIso,
      updatedBy: settings.activeUser.id,
    });

    const prefix = spec.name.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase();
    const ptrPerBase = Math.round(spec.ptrPaise / spec.packSize);

    // Optional expired batch for negative/block testing
    if (spec.includeExpiredBatch) {
      const exp = addDaysIso(now, -25);
      const batchId = `batch-${spec.id}-exp`;
      batches.push({
        id: batchId,
        pharmacyId,
        itemId: spec.id,
        batchNo: `${prefix}EXP01`,
        expiryDate: exp.iso,
        expiryDisplay: exp.display,
        ptrPaise: spec.ptrPaise,
        mrpPaise: spec.mrpPaise,
        supplierName: 'New Bright Medical Agency',
        purchaseBillNo: 'NBMA-2401',
        purchaseDate: addDaysIso(now, -400).iso,
        updatedAt: nowIso,
        updatedBy: settings.activeUser.id,
      });
      movements.push({
        id: `mov-open-${batchId}`,
        pharmacyId,
        itemId: spec.id,
        batchId,
        type: 'OPENING',
        qtyUnitsDelta: spec.packSize * 4,
        unitCostPaise: ptrPerBase,
        referenceType: 'OPENING',
        referenceId: 'SEED-OPENING',
        counterId,
        createdAt: addDaysIso(now, -30).iso + 'T09:00:00.000Z',
        createdBy: settings.activeUser.id,
      });
    }

    // Primary batch (near-expiry if flagged, otherwise healthy 240-620 days)
    const days1 = spec.nearExpiry ? 45 : 240 + ((idx * 37) % 360);
    const exp1 = addDaysIso(now, days1);
    const batch1Id = `batch-${spec.id}-a`;
    const batch1No =
      spec.id === 'item-01'
        ? 'AUG2409'
        : spec.id === 'item-02'
          ? 'PND8812'
          : spec.id === 'item-03'
            ? 'TLM9134'
            : spec.id === 'item-04'
              ? 'CLP1102'
              : spec.id === 'item-05'
                ? 'CTZ0449'
                : `${prefix}${100 + idx}`;

    batches.push({
      id: batch1Id,
      pharmacyId,
      itemId: spec.id,
      batchNo: batch1No,
      expiryDate: exp1.iso,
      expiryDisplay: exp1.display,
      ptrPaise: spec.ptrPaise,
      mrpPaise: spec.mrpPaise,
      supplierName: idx % 2 === 0 ? 'New Bright Medical Agency' : 'Apex Pharma Distributors',
      purchaseBillNo: `NBMA-${3100 + idx}`,
      purchaseDate: addDaysIso(now, -20).iso,
      updatedAt: nowIso,
      updatedBy: settings.activeUser.id,
    });

    const openingQty = spec.outOfStock
      ? 0
      : spec.lowStock
        ? spec.packSize * 1
        : spec.packSize * (12 + (idx % 10));

    if (openingQty > 0) {
      movements.push({
        id: `mov-open-${batch1Id}`,
        pharmacyId,
        itemId: spec.id,
        batchId: batch1Id,
        type: 'OPENING',
        qtyUnitsDelta: openingQty,
        unitCostPaise: ptrPerBase,
        referenceType: 'OPENING',
        referenceId: 'SEED-OPENING',
        counterId,
        createdAt: addDaysIso(now, -15).iso + 'T09:00:00.000Z',
        createdBy: settings.activeUser.id,
      });
    }

    // Secondary fresher batch for first 12 items to demonstrate FEFO selection
    if (idx < 12) {
      const exp2 = addDaysIso(now, 520 + idx * 15);
      const batch2Id = `batch-${spec.id}-b`;
      batches.push({
        id: batch2Id,
        pharmacyId,
        itemId: spec.id,
        batchNo: `${prefix}${800 + idx}`,
        expiryDate: exp2.iso,
        expiryDisplay: exp2.display,
        ptrPaise: spec.ptrPaise,
        mrpPaise: spec.mrpPaise,
        supplierName: 'Apex Pharma Distributors',
        purchaseBillNo: `APD-${4100 + idx}`,
        purchaseDate: addDaysIso(now, -5).iso,
        updatedAt: nowIso,
        updatedBy: settings.activeUser.id,
      });
      movements.push({
        id: `mov-open-${batch2Id}`,
        pharmacyId,
        itemId: spec.id,
        batchId: batch2Id,
        type: 'OPENING',
        qtyUnitsDelta: spec.packSize * 8,
        unitCostPaise: ptrPerBase,
        referenceType: 'OPENING',
        referenceId: 'SEED-OPENING',
        counterId,
        createdAt: addDaysIso(now, -5).iso + 'T10:00:00.000Z',
        createdBy: settings.activeUser.id,
      });
    }
  });

  const customers: Customer[] = [
    {
      id: 'cust-01',
      pharmacyId,
      name: 'Rajesh Patel',
      phone: '9820144321',
      age: 46,
      sex: 'M',
      address: 'Bandra West, Mumbai',
      loyaltyPoints: 420,
      updatedAt: nowIso,
      updatedBy: settings.activeUser.id,
    },
    {
      id: 'cust-02',
      pharmacyId,
      name: 'Sunita Deshmukh',
      phone: '9821122334',
      age: 58,
      sex: 'F',
      address: 'Pali Hill, Mumbai',
      loyaltyPoints: 180,
      updatedAt: nowIso,
      updatedBy: settings.activeUser.id,
    },
    {
      id: 'cust-03',
      pharmacyId,
      name: 'Mohammed Irfan',
      phone: '9833445566',
      age: 34,
      sex: 'M',
      address: 'Khar West, Mumbai',
      loyaltyPoints: 90,
      updatedAt: nowIso,
      updatedBy: settings.activeUser.id,
    },
  ];

  const ledger: CustomerLedgerEntry[] = [
    {
      id: 'led-seed-1',
      pharmacyId,
      customerId: 'cust-02',
      type: 'CREDIT_SALE',
      amountPaise: 145000,
      paymentMode: 'CREDIT',
      referenceInvoiceNo: 'OLD-CREDIT-101',
      note: 'Monthly diabetic medicines credit',
      createdAt: addDaysIso(now, -18).iso + 'T11:20:00.000Z',
      createdBy: settings.activeUser.id,
    },
    {
      id: 'led-seed-2',
      pharmacyId,
      customerId: 'cust-03',
      type: 'CREDIT_SALE',
      amountPaise: 280000,
      paymentMode: 'CREDIT',
      referenceInvoiceNo: 'OLD-CREDIT-084',
      note: 'Post-op discharge kit',
      createdAt: addDaysIso(now, -42).iso + 'T16:10:00.000Z',
      createdBy: settings.activeUser.id,
    },
  ];

  const expenses: ExpenseRecord[] = [
    {
      id: 'exp-seed-1',
      pharmacyId,
      date: addDaysIso(now, -2).iso,
      category: 'ELECTRICITY',
      amountPaise: 485000,
      paymentMode: 'UPI',
      note: 'Monthly cold-chain & shop electricity bill',
      createdAt: nowIso,
      createdBy: settings.activeUser.id,
      updatedAt: nowIso,
    },
    {
      id: 'exp-seed-2',
      pharmacyId,
      date: addDaysIso(now, 0).iso,
      category: 'TRANSPORT',
      amountPaise: 45000,
      paymentMode: 'CASH',
      note: 'Wholesaler emergency stock courier',
      createdAt: nowIso,
      createdBy: settings.activeUser.id,
      updatedAt: nowIso,
    },
  ];

  await db.transaction(
    'rw',
    [db.items, db.batches, db.stockMovements, db.customers, db.customerLedger, db.expenses],
    async () => {
      await db.items.bulkPut(items);
      await db.batches.bulkPut(batches);
      await db.stockMovements.bulkPut(movements);
      await db.customers.bulkPut(customers);
      await db.customerLedger.bulkPut(ledger);
      await db.expenses.bulkPut(expenses);
    }
  );
}
