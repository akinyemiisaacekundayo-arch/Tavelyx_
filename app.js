const STORAGE_KEY = "shopflow_mvp_v1";
const BACKUP_META_KEY = "tavelyx_backup_meta_v1";
const BACKUP_FORMAT = "tavelyx-backup";
const BACKUP_VERSION = 1;
const MAX_BACKUP_BYTES = 10 * 1024 * 1024;
const emptyState = { products: [], sales: [], expenses: [], debts: [] };
let state = loadState();
let currentView = "dashboard";
const content = document.querySelector("#content");
const pageTitle = document.querySelector("#pageTitle");

function loadState(){ try{return {...emptyState,...JSON.parse(localStorage.getItem(STORAGE_KEY)||"{}")};}catch{return {...emptyState};} }
function saveState(){ localStorage.setItem(STORAGE_KEY,JSON.stringify(state)); }
function money(n){ return new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:0}).format(Number(n)||0); }
function today(){ return new Date().toISOString().slice(0,10); }
function dateLabel(d){ return new Date(d+"T12:00:00").toLocaleDateString("en-NG",{day:"numeric",month:"short"}); }
function salesToday(){ return state.sales.filter(s=>s.date===today()); }
function revenueToday(){ return salesToday().reduce((sum,s)=>sum+s.total,0); }
function grossProfitToday(){ return salesToday().reduce((sum,s)=>sum+s.profit,0); }
function lowStock(){ return state.products.filter(p=>p.stock<=p.lowStock); }
function totalStockValue(){ return state.products.reduce((sum,p)=>sum+p.cost*p.stock,0); }
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function setView(view){currentView=view;document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.view===view));pageTitle.textContent=({dashboard:"Dashboard",products:"Products",sales:"Sales",expenses:"Expenses",debts:"Customer debts",profit:"Profit analytics",reports:"Reports",backup:"Backup & restore"})[view]||"Tavelyx";render();}
function toast(message){const el=document.querySelector("#toast");el.textContent=message;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2500);}
function empty(message){return `<div class="empty-state">${message}</div>`;}
function metric(title,value,foot,icon){return `<div class="metric-card"><div class="metric-top"><span>${title}</span><span class="metric-icon">${icon}</span></div><div class="metric-value">${value}</div><div class="metric-foot">${foot}</div></div>`;}
function render(){
 if(currentView==="dashboard") renderDashboard();
 if(currentView==="products") renderProducts();
 if(currentView==="sales") renderSales();
 if(currentView==="expenses") renderExpenses();
 if(currentView==="debts") renderDebts();
 if(currentView==="profit") renderProfit();
 if(currentView==="reports") renderReports();
 if(currentView==="backup") renderBackup();
}
function renderDashboard(){
 const recent=[...state.sales].sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).slice(0,5);
 const last7=Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(d.getDate()-(6-i));const key=d.toISOString().slice(0,10);return {key,label:d.toLocaleDateString("en",{weekday:"short"}),value:state.sales.filter(s=>s.date===key).reduce((sum,s)=>sum+s.total,0)};});
 const max=Math.max(...last7.map(x=>x.value),1);
 content.innerHTML=`<div class="welcome-row"><div><h2>Good day 👋</h2><p>Here's what's happening in your store today.</p></div><button class="secondary-btn" onclick="openDialog('productDialog')">＋ Add product</button></div>
 <div class="cards">${metric("Today's revenue",money(revenueToday()),`${salesToday().length} transaction(s) today`,"₦")}${metric("Estimated gross profit",money(grossProfitToday()),"Before expenses","↗")}${metric("Products in store",state.products.length,`${state.products.reduce((s,p)=>s+p.stock,0)} units in stock`,"▣")}${metric("Low-stock items",lowStock().length,"Needs attention","⚠")}</div>
 <div class="layout-two"><section class="panel"><div class="panel-heading"><h3>Sales overview</h3><small>Last 7 days</small></div><div class="chart-wrap">${last7.map(d=>`<div class="bar-col"><span class="bar-value">${d.value?money(d.value):""}</span><div class="bar" style="height:${Math.max(4,d.value/max*72)}%"></div><span class="bar-label">${d.label}</span></div>`).join("")}</div></section>
 <section class="panel"><div class="panel-heading"><h3>Stock alerts</h3><small>${lowStock().length} items</small></div><div class="stock-list">${lowStock().slice(0,5).map(p=>`<div class="stock-row"><div class="stock-info"><div class="product-avatar">${esc(p.name.slice(0,1).toUpperCase())}</div><div><strong>${esc(p.name)}</strong><small>${esc(p.category||"Uncategorized")}</small></div></div><span class="pill low">${p.stock} left</span></div>`).join("")||empty("All products are sufficiently stocked 🎉")}</div></section></div>
 <section class="panel"><div class="panel-heading"><h3>Recent sales</h3><button class="secondary-btn" onclick="setView('sales')">View all</button></div>${recent.length?`<div class="table-wrap"><table><thead><tr><th>Product</th><th>Customer</th><th>Date</th><th>Payment</th><th>Total</th></tr></thead><tbody>${recent.map(s=>`<tr><td><strong>${esc(s.productName)}</strong></td><td>${esc(s.customer||"Walk-in")}</td><td>${dateLabel(s.date)}</td><td>${esc(s.payment)}</td><td><strong>${money(s.total)}</strong></td></tr>`).join("")}</tbody></table></div>`:empty("No sales recorded yet. Make your first sale to see it here.")}</section>`;
}
function renderProducts(){
 content.innerHTML=`<div class="view-toolbar"><input class="search" id="productSearch" placeholder="Search products..." oninput="filterProducts(this.value)"><button class="primary-btn" onclick="openDialog('productDialog')">＋ Add product</button></div><section class="panel"><div class="panel-heading"><h3>Product inventory</h3><small>${state.products.length} products · Stock value ${money(totalStockValue())}</small></div><div id="productsTable">${productsTable(state.products)}</div></section>`;
}
function productsTable(products){if(!products.length)return empty("No products yet. Add your first product.");return `<div class="table-wrap"><table><thead><tr><th>Product</th><th>Category</th><th>Cost</th><th>Price</th><th>Stock</th><th>Status</th><th></th></tr></thead><tbody>${products.map(p=>`<tr><td><strong>${esc(p.name)}</strong></td><td>${esc(p.category||"—")}</td><td>${money(p.cost)}</td><td>${money(p.price)}</td><td>${p.stock}</td><td><span class="pill ${p.stock<=p.lowStock?"low":"good"}">${p.stock<=p.lowStock?"Low stock":"In stock"}</span></td><td><div class="product-actions"><button class="icon-btn edit" title="Edit product" onclick="editProduct('${p.id}')">Edit</button><button class="icon-btn delete" title="Delete product" onclick="deleteProduct('${p.id}')">×</button></div></td></tr>`).join("")}</tbody></table></div>`;}
function filterProducts(q){const found=state.products.filter(p=>p.name.toLowerCase().includes(q.toLowerCase())||(p.category||"").toLowerCase().includes(q.toLowerCase()));document.querySelector("#productsTable").innerHTML=productsTable(found);}
function editProduct(id){
 const product=state.products.find(p=>p.id===id);if(!product)return;
 const form=document.querySelector("#productForm");
 form.elements.productId.value=product.id;
 form.elements.name.value=product.name;
 form.elements.price.value=product.price;
 form.elements.cost.value=product.cost;
 form.elements.stock.value=product.stock;
 form.elements.lowStock.value=product.lowStock;
 form.elements.category.value=product.category||"";
 document.querySelector("#productDialogTitle").textContent="Edit product";
 document.querySelector("#productForm button[type=submit]").textContent="Save changes";
 document.querySelector("#productDialog").showModal();
}
function deleteProduct(id){if(!confirm("Delete this product?"))return;state.products=state.products.filter(p=>p.id!==id);saveState();render();toast("Product deleted");}
function renderSales(){const rows=[...state.sales].sort((a,b)=>b.createdAt.localeCompare(a.createdAt));content.innerHTML=`<div class="view-toolbar"><div class="debt-note">Recorded transactions automatically update product stock.</div><button class="primary-btn" onclick="openDialog('saleDialog')">＋ New sale</button></div><section class="panel"><div class="panel-heading"><h3>Sales history</h3><small>${rows.length} transactions · ${money(rows.reduce((s,x)=>s+x.total,0))} total</small></div>${rows.length?`<div class="table-wrap"><table><thead><tr><th>Product</th><th>Customer</th><th>Qty</th><th>Date</th><th>Payment</th><th>Total</th><th>Profit</th></tr></thead><tbody>${rows.map(s=>`<tr><td><strong>${esc(s.productName)}</strong></td><td>${esc(s.customer||"Walk-in")}</td><td>${s.quantity}</td><td>${dateLabel(s.date)}</td><td>${esc(s.payment)}</td><td>${money(s.total)}</td><td>${money(s.profit)}</td></tr>`).join("")}</tbody></table></div>`:empty("No sales yet.")}</section>`;}
function renderExpenses(){const rows=[...state.expenses].sort((a,b)=>b.createdAt.localeCompare(a.createdAt));content.innerHTML=`<div class="view-toolbar"><p class="debt-note">Keep a record of the costs of running your shop.</p><button class="primary-btn" onclick="openDialog('expenseDialog')">＋ Add expense</button></div><section class="panel"><div class="panel-heading"><h3>Expense history</h3><small>${money(rows.reduce((s,e)=>s+e.amount,0))} recorded</small></div>${rows.length?`<div class="table-wrap"><table><thead><tr><th>Description</th><th>Category</th><th>Date</th><th>Amount</th></tr></thead><tbody>${rows.map(e=>`<tr><td><strong>${esc(e.description)}</strong></td><td>${esc(e.category)}</td><td>${dateLabel(e.date)}</td><td>${money(e.amount)}</td></tr>`).join("")}</tbody></table></div>`:empty("No expenses recorded yet.")}</section>`;}
function debtPaid(s){return Math.min(Number(s.paidAmount)||0,Number(s.total)||0);}
function debtBalance(s){return Math.max(0,(Number(s.total)||0)-debtPaid(s));}
function debtStatus(s){return debtBalance(s)<=0?"Paid":debtPaid(s)>0?"Partially paid":"Unpaid";}
function renderDebts(){
 const owed=state.sales.filter(s=>s.payment==="Credit");
 const outstanding=owed.filter(s=>debtBalance(s)>0);
 const settled=owed.filter(s=>debtBalance(s)<=0);
 const totalOutstanding=owed.reduce((sum,s)=>sum+debtBalance(s),0);
 const totalCollected=owed.reduce((sum,s)=>sum+debtPaid(s),0);
 content.innerHTML=`<div class="cards">${metric("Outstanding balance",money(totalOutstanding),`${outstanding.length} debt(s) still open`,"₦")}${metric("Collected from credit",money(totalCollected),"Payments received", "✓")}${metric("Fully paid debts",settled.length,`${owed.length} credit sale(s) in total`,"✓")}${metric("Customers owing",new Set(outstanding.map(s=>(s.customer||"Unnamed customer").trim().toLowerCase())).size,"Unique customers", "◷")}</div>
 <section class="panel"><div class="panel-heading"><h3>Customer debts</h3><small>${owed.length} credit sale(s)</small></div>
 ${owed.length?`<div class="table-wrap"><table><thead><tr><th>Customer</th><th>Product</th><th>Sale date</th><th>Original debt</th><th>Paid</th><th>Balance</th><th>Status</th><th>Actions</th></tr></thead><tbody>${[...owed].sort((a,b)=>debtBalance(b)-debtBalance(a)).map(s=>{const balance=debtBalance(s),status=debtStatus(s);return `<tr><td><strong>${esc(s.customer||"Unnamed customer")}</strong></td><td>${esc(s.productName)}</td><td>${dateLabel(s.date)}</td><td>${money(s.total)}</td><td>${money(debtPaid(s))}</td><td><strong>${money(balance)}</strong></td><td><span class="pill ${status==="Paid"?"good":status==="Partially paid"?"low":"low"}">${status}</span></td><td><div class="product-actions">${balance>0?`<button class="secondary-btn small-btn" onclick="openPayment('${s.id}')">Record payment</button>`:`<button class="secondary-btn small-btn" onclick="viewPayments('${s.id}')">Payment history</button>`}<button class="secondary-btn small-btn" onclick="viewPayments('${s.id}')">History</button></div></td></tr>`;}).join("")}</tbody></table></div>`:empty("No credit sales have been recorded yet. Select Credit when recording a sale to track what a customer owes.")}
 <p class="debt-note">Record full or partial payments. Tavelyx updates the remaining balance and marks a debt as paid when the balance reaches zero.</p></section>`;
}
function openPayment(id){const sale=state.sales.find(s=>s.id===id);if(!sale)return;const balance=debtBalance(sale);if(balance<=0){toast("This debt is already fully paid.");return;}const form=document.querySelector("#paymentForm");form.elements.saleId.value=id;form.elements.amount.max=balance;form.elements.amount.value=balance;form.elements.amount.placeholder=`Maximum ${balance}`;form.elements.paymentDate.value=today();document.querySelector("#paymentCustomer").textContent=sale.customer||"Unnamed customer";document.querySelector("#paymentBalance").textContent=money(balance);document.querySelector("#paymentDialog").showModal();}
function viewPayments(id){const sale=state.sales.find(s=>s.id===id);if(!sale)return;const payments=Array.isArray(sale.payments)?sale.payments:[];const lines=payments.length?payments.map(p=>`${dateLabel(p.date)} — ${money(p.amount)} via ${p.method}`).join("\n"):"No payment entries have been recorded yet.";alert(`Payment history for ${sale.customer||"Unnamed customer"}\n${sale.productName}\nOriginal debt: ${money(sale.total)}\nTotal paid: ${money(debtPaid(sale))}\nBalance: ${money(debtBalance(sale))}\n\n${lines}`);}

function periodDates(period){
 const end=new Date();end.setHours(0,0,0,0);
 if(period==="all")return {start:null,end:end.toISOString().slice(0,10)};
 const days=period==="7"?7:30;const start=new Date(end);start.setDate(start.getDate()-(days-1));
 return {start:start.toISOString().slice(0,10),end:end.toISOString().slice(0,10)};
}
function inPeriod(item,range){return (!range.start||item.date>=range.start)&&item.date<=range.end;}
function renderProfit(){
 const period=document.querySelector("#profitPeriod")?.value||"30";
 const range=periodDates(period);
 const sales=state.sales.filter(s=>inPeriod(s,range));
 const expenses=state.expenses.filter(e=>inPeriod(e,range));
 const revenue=sales.reduce((sum,s)=>sum+(Number(s.total)||0),0);
 const gross=sales.reduce((sum,s)=>sum+(Number(s.profit)||0),0);
 const cogs=revenue-gross;
 // Stock purchases are inventory assets; product cost is counted as COGS when sold.
 const stockPurchases=expenses.filter(e=>e.category==="Stock purchase").reduce((sum,e)=>sum+(Number(e.amount)||0),0);
 const operating=expenses.filter(e=>e.category!=="Stock purchase").reduce((sum,e)=>sum+(Number(e.amount)||0),0);
 const net=gross-operating;
 const outstanding=state.sales.filter(s=>s.payment==="Credit"&&inPeriod(s,range)).reduce((sum,s)=>sum+debtBalance(s),0);
 const margin=revenue>0?(gross/revenue*100):0;
 const label=period==="all"?"All time":period==="7"?"Last 7 days":"Last 30 days";
 const daily=Array.from({length:7},(_,i)=>{const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-(6-i));const key=d.toISOString().slice(0,10);const daySales=state.sales.filter(s=>s.date===key);const dayExpenses=state.expenses.filter(e=>e.date===key&&e.category!=="Stock purchase");const gp=daySales.reduce((sum,s)=>sum+(Number(s.profit)||0),0);const ex=dayExpenses.reduce((sum,e)=>sum+(Number(e.amount)||0),0);return {label:d.toLocaleDateString("en-NG",{weekday:"short"}),net:gp-ex};});
 const max=Math.max(...daily.map(d=>Math.abs(d.net)),1);
 content.innerHTML=`<div class="view-toolbar"><div><p class="debt-note">Understand what your shop earns after product costs and running expenses.</p></div><label class="period-control">Period <select id="profitPeriod" onchange="renderProfit()"><option value="7" ${period==="7"?"selected":""}>Last 7 days</option><option value="30" ${period==="30"?"selected":""}>Last 30 days</option><option value="all" ${period==="all"?"selected":""}>All time</option></select></label></div>
 <div class="cards">${metric("Sales revenue",money(revenue),`${sales.length} sale(s) · ${label}`,"↗")}${metric("Gross profit",money(gross),"Revenue minus cost of goods sold","₦")}${metric("Operating expenses",money(operating),"Excludes stock purchases","↘")}${metric("Estimated net profit",money(net),net>=0?"After recorded operating expenses":"Expenses are above gross profit",net>=0?"✓":"!")}</div>
 <div class="layout-two"><section class="panel"><div class="panel-heading"><h3>Net profit trend</h3><small>Last 7 days</small></div><div class="chart-wrap">${daily.map(d=>`<div class="bar-col"><span class="bar-value">${d.net?money(d.net):"₦0"}</span><div class="bar" style="height:${Math.max(4,Math.abs(d.net)/max*72)}%;${d.net<0?"background:linear-gradient(180deg,#e59a75,#bd5545)":""}"></div><span class="bar-label">${d.label}</span></div>`).join("")}</div></section>
 <section class="panel"><div class="panel-heading"><h3>Profit breakdown</h3><small>${label}</small></div><div class="stock-list"><div class="stock-row"><span>Sales revenue</span><strong>${money(revenue)}</strong></div><div class="stock-row"><span>Cost of goods sold</span><strong>− ${money(cogs)}</strong></div><div class="stock-row"><span>Gross profit</span><strong>${money(gross)}</strong></div><div class="stock-row"><span>Operating expenses</span><strong>− ${money(operating)}</strong></div><div class="stock-row"><span><strong>Estimated net profit</strong></span><strong>${money(net)}</strong></div><div class="stock-row"><span>Gross profit margin</span><strong>${margin.toFixed(1)}%</strong></div></div></section></div>
 <section class="panel"><div class="panel-heading"><h3>Other financial details</h3><small>${label}</small></div><div class="stock-list"><div class="stock-row"><span>Credit sales still outstanding</span><strong>${money(outstanding)}</strong></div><div class="stock-row"><span>Stock purchases recorded</span><strong>${money(stockPurchases)}</strong></div></div><p class="debt-note">Sales revenue includes credit sales when recorded; customer repayments are not counted again as new revenue. Stock purchases are shown separately and excluded from operating expenses to avoid double-counting product costs. Profit is an estimate based on the product costs and expenses recorded in Tavelyx.</p></section>`;
}


function readBackupMeta(){try{return JSON.parse(localStorage.getItem(BACKUP_META_KEY)||"null");}catch{return null;}}
function formatBackupDate(value){if(!value)return "No backup activity recorded on this browser yet";const d=new Date(value);return Number.isNaN(d.getTime())?"Backup date unavailable":d.toLocaleString("en-NG",{dateStyle:"medium",timeStyle:"short"});}
function renderBackup(){
 const meta=readBackupMeta();
 const counts=[`${state.products.length} products`,`${state.sales.length} sales`,`${state.expenses.length} expenses`,`${state.sales.filter(s=>s.payment==="Credit").length} credit sales`];
 content.innerHTML=`<div class="welcome-row"><div><h2>Keep your business records safe</h2><p>Create a backup before changing devices, clearing browser data or testing major updates.</p></div></div>
 <div class="backup-grid"><section class="panel backup-card"><div class="backup-icon">↓</div><h3>Create a backup</h3><p>Download a copy of your Tavelyx records as a JSON file. Keep it somewhere safe, such as another device or a trusted cloud drive.</p><button class="primary-btn" id="createBackupBtn">Download backup</button></section>
 <section class="panel backup-card"><div class="backup-icon">↑</div><h3>Restore a backup</h3><p>Choose a Tavelyx backup file to restore your records on this browser. Restoring replaces the records currently stored here.</p><button class="secondary-btn" id="chooseBackupBtn">Choose backup file</button><input id="backupFileInput" type="file" accept=".json,application/json" hidden></section></div>
 <section class="panel"><div class="panel-heading"><h3>Backup status</h3><span class="pill ${meta?.at?"good":"low"}">${meta?.at?"Backup available":"Not backed up yet"}</span></div><div class="backup-status"><div><small>Last backup or restore on this browser</small><strong>${esc(formatBackupDate(meta?.at))}</strong></div><div><small>Records currently stored</small><strong>${counts.map(esc).join(" · ")}</strong></div></div></section>
 <section class="panel backup-warning"><strong>Important</strong><p>Backups contain business information, including customer names, sales and debt records. Keep the file private. A backup downloaded to this device is not an automatic cloud backup, and it will not update itself when you make new sales.</p></section>`;
 document.querySelector("#createBackupBtn").addEventListener("click",createBackup);
 document.querySelector("#chooseBackupBtn").addEventListener("click",()=>document.querySelector("#backupFileInput").click());
 document.querySelector("#backupFileInput").addEventListener("change",handleBackupFile);
}
function createBackup(){
 try{
  const payload={format:BACKUP_FORMAT,version:BACKUP_VERSION,app:"Tavelyx",storageKey:STORAGE_KEY,exportedAt:new Date().toISOString(),data:state};
  const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob);const a=document.createElement("a");
  const stamp=new Date().toISOString().replace(/[:.]/g,"-");a.href=url;a.download=`Tavelyx_Backup_${stamp}.json`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  try{localStorage.setItem(BACKUP_META_KEY,JSON.stringify({at:payload.exportedAt}));}catch(metaError){console.warn("Backup downloaded, but backup date could not be saved.",metaError);}
  toast("Backup downloaded successfully.");renderBackup();
 }catch(error){console.error(error);toast("Could not create backup. Check available device storage.");}
}
function validateBackup(payload){
 if(!payload||typeof payload!=="object"||Array.isArray(payload))return "This file is not a valid Tavelyx backup.";
 if(payload.format!==BACKUP_FORMAT||payload.app!=="Tavelyx")return "This file was not created by Tavelyx.";
 if(payload.version!==BACKUP_VERSION)return "This backup version is not supported by this version of Tavelyx.";
 if(payload.storageKey!==STORAGE_KEY)return "This backup belongs to a different Tavelyx data store and cannot be safely restored.";
 if(!payload.data||typeof payload.data!=="object"||Array.isArray(payload.data))return "The backup is missing its business data.";
 for(const key of Object.keys(emptyState)){if(!Array.isArray(payload.data[key]))return `The backup has invalid or missing ${key} records.`;}
 const validNumber=v=>Number.isFinite(Number(v));
 if(!payload.data.products.every(x=>x&&typeof x.name==="string"&&validNumber(x.price)&&validNumber(x.cost)&&validNumber(x.stock)))return "One or more product records are damaged.";
 if(!payload.data.sales.every(x=>x&&typeof x.productName==="string"&&validNumber(x.total)&&validNumber(x.quantity)&&(!Array.isArray(x.payments)||x.payments.every(p=>p&&validNumber(p.amount)))))return "One or more sales records are damaged.";
 if(!payload.data.expenses.every(x=>x&&typeof x.description==="string"&&validNumber(x.amount)))return "One or more expense records are damaged.";
 if(!payload.data.debts.every(x=>x&&typeof x==="object"&&!Array.isArray(x)))return "One or more debt records are damaged.";
 return null;
}
async function handleBackupFile(event){
 const file=event.target.files?.[0];event.target.value="";if(!file)return;
 if(file.size>MAX_BACKUP_BYTES){toast("This backup is larger than the 10 MB limit.");return;}
 try{
  const payload=JSON.parse(await file.text());const problem=validateBackup(payload);
  if(problem){toast(problem);return;}
  const d=payload.data;const summary=`Products: ${d.products.length}\nSales: ${d.sales.length}\nExpenses: ${d.expenses.length}\nCredit sales: ${d.sales.filter(s=>s.payment==="Credit").length}`;
  const when=formatBackupDate(payload.exportedAt);
  const approved=confirm(`Restore this Tavelyx backup?\n\nBackup date: ${when}\n${summary}\n\nWARNING: This will replace the Tavelyx records currently stored in this browser. Export a backup of the current records first if you may need them. This cannot be undone.`);
  if(!approved)return;
  const restored={...emptyState,...d};
  const previous=localStorage.getItem(STORAGE_KEY);
  try{localStorage.setItem(STORAGE_KEY,JSON.stringify(restored));}
  catch(error){if(previous===null)localStorage.removeItem(STORAGE_KEY);else localStorage.setItem(STORAGE_KEY,previous);throw error;}
  state=restored;try{localStorage.setItem(BACKUP_META_KEY,JSON.stringify({at:new Date().toISOString(),restoredFrom:payload.exportedAt||null}));}catch(metaError){console.warn("Restore completed, but backup status could not be saved.",metaError);}
  setView("dashboard");toast("Backup restored successfully.");
 }catch(error){console.error(error);toast("Could not read or restore this file. Your existing records have not been intentionally changed.");}
}

function renderReports(){const totalSales=state.sales.reduce((s,x)=>s+x.total,0),totalProfit=state.sales.reduce((s,x)=>s+x.profit,0),totalExpenses=state.expenses.reduce((s,x)=>s+x.amount,0);const productUnits=state.products.reduce((s,p)=>s+p.stock,0);content.innerHTML=`<div class="cards">${metric("Total sales",money(totalSales),`${state.sales.length} transactions`,"↗")}${metric("Gross profit",money(totalProfit),"Sales minus product costs","₦")}${metric("Expenses",money(totalExpenses),"Recorded operating expenses","↘")}${metric("Inventory units",productUnits,"Units currently in stock","▣")}</div><section class="panel"><div class="panel-heading"><h3>Business summary</h3><small>All-time totals</small></div><div class="stock-list"><div class="stock-row"><span>Sales revenue</span><strong>${money(totalSales)}</strong></div><div class="stock-row"><span>Gross profit (estimated)</span><strong>${money(totalProfit)}</strong></div><div class="stock-row"><span>Expenses recorded</span><strong>${money(totalExpenses)}</strong></div><div class="stock-row"><span>Estimated profit after recorded expenses</span><strong>${money(totalProfit-totalExpenses)}</strong></div><div class="stock-row"><span>Inventory cost value</span><strong>${money(totalStockValue())}</strong></div></div></section>`;}
function openDialog(id){if(id==="saleDialog"){const select=document.querySelector("#saleProduct");select.innerHTML=state.products.filter(p=>p.stock>0).map(p=>`<option value="${p.id}">${esc(p.name)} — ${p.stock} in stock (${money(p.price)})</option>`).join("");if(!select.options.length){toast("Add products with stock before recording sales.");return;}}document.getElementById(id).showModal();}
document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",()=>{const dialog=document.getElementById(b.dataset.close);dialog.close();if(b.dataset.close==="productDialog"){document.querySelector("#productForm").reset();document.querySelector("#productDialogTitle").textContent="Add a product";document.querySelector("#productForm button[type=submit]").textContent="Save product";}}));
document.querySelector("#productForm").addEventListener("submit",e=>{
 e.preventDefault();const f=new FormData(e.target),id=f.get("productId");
 const productData={name:f.get("name").trim(),price:Number(f.get("price")),cost:Number(f.get("cost")),stock:Number(f.get("stock")),lowStock:Number(f.get("lowStock")),category:f.get("category").trim()};
 if(id){const existing=state.products.find(p=>p.id===id);if(existing)Object.assign(existing,productData);toast("Product updated successfully");}
 else{state.products.push({id:crypto.randomUUID(),...productData});toast("Product added successfully");}
 saveState();e.target.reset();document.querySelector("#productDialogTitle").textContent="Add a product";document.querySelector("#productForm button[type=submit]").textContent="Save product";document.querySelector("#productDialog").close();render();
});
document.querySelector("#saleForm").addEventListener("submit",e=>{e.preventDefault();const f=new FormData(e.target),product=state.products.find(p=>p.id===f.get("product")),qty=Number(f.get("quantity"));if(!product||qty<1||qty>product.stock){toast("Check the product and quantity available.");return;}const total=product.price*qty,profit=(product.price-product.cost)*qty;product.stock-=qty;state.sales.push({id:crypto.randomUUID(),productId:product.id,productName:product.name,quantity:qty,total,profit,payment:f.get("payment"),customer:f.get("customer").trim(),date:today(),createdAt:new Date().toISOString()});saveState();e.target.reset();document.querySelector("#saleDialog").close();render();toast("Sale recorded");});
document.querySelector("#expenseForm").addEventListener("submit",e=>{e.preventDefault();const f=new FormData(e.target);state.expenses.push({id:crypto.randomUUID(),description:f.get("description").trim(),amount:Number(f.get("amount")),category:f.get("category"),date:today(),createdAt:new Date().toISOString()});saveState();e.target.reset();document.querySelector("#expenseDialog").close();render();toast("Expense saved");});
document.querySelector("#paymentForm").addEventListener("submit",e=>{e.preventDefault();const f=new FormData(e.target),sale=state.sales.find(s=>s.id===f.get("saleId"));if(!sale)return;const amount=Number(f.get("amount")),balance=debtBalance(sale);if(!Number.isFinite(amount)||amount<=0||amount>balance){toast(`Enter an amount between ₦1 and ${money(balance)}.`);return;}if(!Array.isArray(sale.payments))sale.payments=[];const paymentDate=f.get("paymentDate")||today();sale.payments.push({id:crypto.randomUUID(),amount,method:f.get("method"),date:paymentDate,createdAt:new Date().toISOString()});sale.paidAmount=debtPaid(sale)+amount;saveState();e.target.reset();document.querySelector("#paymentDialog").close();render();toast(debtBalance(sale)===0?"Debt fully paid. Great!":"Payment recorded successfully.");});
document.querySelectorAll(".nav-item").forEach(b=>b.addEventListener("click",()=>{setView(b.dataset.view);document.querySelector("#sidebar").classList.remove("open");}));
document.querySelector("#quickSaleBtn").addEventListener("click",()=>openDialog("saleDialog"));
document.querySelector("#menuToggle").addEventListener("click",()=>document.querySelector("#sidebar").classList.toggle("open"));
document.querySelector("#todayLabel").textContent=new Date().toLocaleDateString("en-NG",{weekday:"short",day:"numeric",month:"short",year:"numeric"});
render();
