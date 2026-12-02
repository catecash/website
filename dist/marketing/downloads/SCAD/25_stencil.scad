$fn=64;
module box(x,y,z){cube([x,y,z]);}
module txt(s,size=8,h=1){linear_extrude(h) text(s,size=size,font="DejaVu Sans:style=Bold",halign="center",valign="center");}
module label(s,x,y,z,size=8){translate([x,y,z-.15])txt(s,size,1.15);}
module plate(w,d,h=3,r=3){linear_extrude(h) offset(r=r) translate([r,r]) square([w-2*r,d-2*r]);}
module cat2(){union(){circle(r=15);polygon([[-14,5],[-16,22],[-4,13]]);polygon([[14,5],[16,22],[4,13]]);}}
module paw2(){union(){scale([1.2,1])circle(r=6);for(a=[-60,-20,20,60])translate([9*sin(a),8*cos(a)])circle(r=3.1);}}
module cat(h=3){linear_extrude(h)cat2();}
module paw(h=3){linear_extrude(h)paw2();}
module coin(r=20,h=3){cylinder(r=r,h=h);}
module ring(r=20,t=2,h=3){difference(){cylinder(r=r,h=h);translate([0,0,-1])cylinder(r=r-t,h=h+2);}}
module tray(w,d,h=15,t=2.4){difference(){plate(w,d,h,4);translate([t,t,2.5])plate(w-2*t,d-2*t,h,2);}}
module hole(x,y,r=2){translate([x,y,-1])cylinder(r=r,h=100);}

union(){difference(){plate(110,40,1.5,4);translate([55,20,-1])linear_extrude(4)text("CATE",size=20,font="DejaVu Sans:style=Bold",halign="center",valign="center");}translate([39,18,0])box(18,2,1.5);}
