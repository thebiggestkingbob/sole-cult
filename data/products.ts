export type Sneaker={id:string;name:string;color:string;price:number;brand:string; media?:{src:string; reference:string; sku?:string};sizes:string[]};
const sizes=['36','37','38','39','40','41','42','43','44','45.5'];
export const products:Sneaker[]=[
{id:'air-force',name:"NIKE AIR FORCE 1 '07",color:'Beige Suede / White',price:1700,brand:'Nike',sizes},
{id:'9060',name:'NEW BALANCE 9060',color:'Baby Blue / Cream',price:1730,brand:'New Balance',sizes},
{id:'p6000',name:'NIKE P-6000',color:'Metallic Silver / Brown',price:1500,brand:'Nike',sizes},
{id:'dunk',name:'NIKE DUNK LOW',color:'Brown / Sail',price:1580,brand:'Nike',sizes},
{id:'vomero',name:'NIKE AIR ZOOM VOMERO 5',color:'White / Silver',price:1700,brand:'Nike',sizes},
{id:'samba',name:'ADIDAS SAMBA',color:'White / Black / Gum',price:1600,brand:'adidas',sizes},
{id:'mule',name:'ADIDAS SUEDE MULE',color:'Beige Suede',price:1510,brand:'adidas',sizes},
];
export const zar=(value:number)=>'R'+value.toLocaleString('en-ZA').replace(/[\u00a0\u202f]/g, ' ');

export const displayName = (product: Sneaker) => product.name.toLowerCase().replace(/\b[a-z]/g, first => first.toUpperCase());
