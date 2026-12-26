# The Desolate Hope and Room HTML5 Ports
Webports of TDR & TDH respectively.

***NOT OFFICIAL PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH SCOTT CAWTHON.***

## Listed Games

[The Desolate Room](https://zezuel101.github.io/TDRWeb/)  <img width="16" height="16" alt="image" src="https://github.com/user-attachments/assets/023e0251-2d0c-4202-9cfa-e508651568fe" />

[The Desolate Hope](https://zezuel101.github.io/TDHWeb/)  <img width="16" height="16" alt="image" src="https://github.com/user-attachments/assets/1312ad25-94ab-403b-8000-2804405a112f" />

  
<sup> If you hover in the top right corner you can full screen and lower/raise the volume in The Desoalte Room </sup>

# Documentation and how this came to be  
I've always wanted to port TDH/TDR to the web browser like how IRV77 did with the FNAF Clickteam Series, I had bought over 2 tools on Steam; Clickteam Fusion 2.5 & Its HTML5 Exporter (valued at 120GBP in total) and encountered an issue, this extension calldd gstorex can't be exported to HTML5.  
So began the journey of reverse engineering the very obscure .mfx (Clickteam Extension Files) file format and the extension used to build TDH/TDR originally called gstorex.mfx, basically a .dll but for Clickteam, I was able to use the tiny help of Claude and Ghidra to reverse engineer it back into a Javascript file and change its source code to work with HTML5 exporting. Then came the other issue, Whilst building the HTML5 version of TDR, it would crash nonstop.  
Why? Honestly no idea the first time before I checked the crash dumps and looked into one of its .dlls. An absolutely horrendous bug plagued the export where Fusion would process an image (e.g: 975px x 960px) and if there was transparency in it, it would try and copy the transparency layer but end up running off with the images data, often leaving 100-50 bytes short and causing a crash due to incorrect image handling.  
I was able to fix this by patching it over and making a .mfa image dumper where it would check the resources which the .mfa uses (Spritesheets, images, etc) and repair them. once fully built and ran, it would cause some images to break however nontheless producing a Work In Progress Result. I was able to patch up some of the images by cutting some bits and pieces off.  
I've also made a fresh Javascript file named `desolatetweaker.js` to help both applications fit to the screen. TDRs `desolatetweaker.js` file is slightly different by having an autohide volume bar and fullscreen button in the top right corner that stretches the tiny 4:3 aspect ratio image to fitting the 16:9 screen
  
<sup> it does result in a stretched image however </sup>

## Tools  
All the tools and utils I've made specifically able to do this will be listed in the `tools` folder in `main`.  
`patch_runtime.py`: This is a python script I've used to block Clickteam Fusion 2.5 from overwriting `Runtime.js` (by making a backup `Runtime.js.bak` to circumvent overwriting) 
To run this, go to the address bar in the `src` folder where `Runtime.js` is and `patch_runtime.py`, type in cmd then a command prompt window should pop up, then type in `python patch_runtime.py src/Runtime.js` to patch it and stop overwriting (a .bak should appear)  
.MFA Image dumper: checks your images and fixes them before having incorrect read data/image handling crashes (patching images that were slightly screwed up after repair will be your job. I will not be making a tool for that.)  
gstorex.js: (modified to work in HTML5 exports)

> [!IMPORTANT]
> put `patch_runtime.py` in your `src` folder next to `Runtime.js`.  
>  if you are rebuilding the project again in the same directory, `Runtime.js.bak` is the old one, the new .js is the freshly built one, simply delete the fresh one and remove .bak from the old one to revert incase of anything bad happens.

## Installation instructions

If you have a game you want to export to a HTML5 Runtime or build one in it whilst not being able to have gstorex exported in it, I have you covered.  
Download `gstorex.js` in the `tools` folder in main, then locate `Clickteam Fusion 2.5\Data\Runtime\Html5` and drop it inside the Html5 folder as seen in the image below  
  
<img width="552" height="43" alt="image" src="https://github.com/user-attachments/assets/e851e911-bc2f-40cd-9181-172b469ec59a" />  
  
Make sure to dump your .mfa in the image checker beforehand so there is no image handling crashes then download the fixed .mfa like in the image below.  
  
<img width="517" height="384" alt="image" src="https://github.com/user-attachments/assets/0e83dd54-5f97-4132-80c6-3cd2682d6666" />  
  
Also make sure to right click on the Application and press Preferences and set up all the other stuff (JDK Directory pathname, CC pathname, etc)  
  
<img width="351" height="310" alt="image" src="https://github.com/user-attachments/assets/3807ce75-dda2-4659-b5e3-55a8d8a9501a" />

  
<img width="617" height="464" alt="image" src="https://github.com/user-attachments/assets/b178e2b3-a299-4fa9-af23-9800c07c0b40" />  
  
## Building and running locally

Prerequisites of which you will need:  
  
MFA-Image-Checker  
gstorex.js put in the right folder  
[Python 3.15.3](https://www.python.org/downloads/release/python-3153/) (Or any newer versions)
  
1. Locate Clickteam Fusion 2.5 in Steam and press Launch  
2. Find your project/.mfa file from beforehand and put it in the image checker (if you have any images needing to be fixed, if you are starting from scratch you will not have to do this probably)
<img width="331" height="410" alt="image" src="https://github.com/user-attachments/assets/02d8bcf8-0ab1-44d8-bf2b-c9c958a64541" />
  
3. Open your Project/fixed .mfa file and go down to the properties tab at the bottom right, select your Build type (HTML5 Development for testing or Final Project for finished stuff), select the output directory and project name
<img width="431" height="84" alt="image" src="https://github.com/user-attachments/assets/78fefe94-681a-416e-86ca-a1a028f3275f" />
  
4. Press Build and wait for it to finish  
<sup> or Build and Run if you want to already open it in the browser off the bat </sup>
<img width="401" height="52" alt="image" src="https://github.com/user-attachments/assets/d836426b-ced8-4142-87c8-9fe29c2033e7" />
  
5. You will have your files built like in the image below. (index.html is the webpage, opening this normally will **NOT WORK**, runtime.js is the source code and will link the files and sounds in the resources folder to display and operate in the webpage)
<img width="662" height="89" alt="image" src="https://github.com/user-attachments/assets/c3b76234-5949-45a9-92b3-f62393f7141c" />  

To run it locally if you have not pressed Build & Run, you will need to go into the root folder like what you see above and in the address bar, type cmd, it should open a command prompt window and type in the command:  
`python -m http.server`  
then if you type in `localhost:8000` in your browser it should open up the application.

> [!NOTE]
> Your built results will look very different to mine, which I have changed and removed some stuff to fit the now finished version of the webports.  
> Changes can include: the ugly white Clickteam Canvas Border, a small application inside that canvas, etc.
  
## Sidenotes

If you are willing to do a PR, submit Issues then I will gladly take a look at them, fix them or see if they are good to merge into the main branch.  
If you are also wanting to DM me on any other stuff or this specifically, then my Discord username is **.zezuel** (Yes there is a dot infront).
