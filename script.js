// My first JavaScript experiment!

document.addEventListener("DOMContentLoaded", function () {

    console.log("Welcome to NAOMIVERSE!");

    // Typing animation
    const subtitle = document.querySelector(".subtitle");

    if (subtitle) {

        const originalText = subtitle.textContent.trim();
        let index = 0;

        subtitle.textContent = "";

        function typeText() {

            if (index < originalText.length) {

                subtitle.textContent += originalText.charAt(index);
                index++;

                setTimeout(typeText, 65);
            }
        }

        typeText();
    }

    // Automatically update the copyright year
    const footer = document.querySelector("footer p");

    if (footer) {

        const currentYear = new Date().getFullYear();

        footer.textContent =
            `© ${currentYear} Naomi Kanashima.`;
    }

});
